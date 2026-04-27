import argparse
import logging
import time
from datetime import datetime, timedelta
from logging.handlers import RotatingFileHandler
from pathlib import Path

import pytz

from conn import get_supabase_connection, get_mysql_connection

# ── 로그 설정 ────────────────────────────────────────────────────────────────

LOG_FILE = Path(__file__).parent.parent / "logs" / "daily_sync_adcost.log"
LOG_FILE.parent.mkdir(parents=True, exist_ok=True)

logger = logging.getLogger("adcost_daily_sync")
logger.setLevel(logging.INFO)

_fmt = logging.Formatter("[%(asctime)s] %(message)s", datefmt="%Y-%m-%d %H:%M:%S")

_fh = RotatingFileHandler(LOG_FILE, maxBytes=5 * 1024 * 1024, backupCount=3, encoding="utf-8")
_fh.setLevel(logging.INFO)
_fh.setFormatter(_fmt)

_ch = logging.StreamHandler()
_ch.setLevel(logging.INFO)
_ch.setFormatter(_fmt)

logger.addHandler(_fh)
logger.addHandler(_ch)


# ── 컬러 출력 클래스 ──────────────────────────────────────────────────────────

class C:
    RESET  = "\033[0m"
    BOLD   = "\033[1m"
    GREEN  = "\033[92m"
    YELLOW = "\033[93m"
    RED    = "\033[91m"
    CYAN   = "\033[96m"

    @staticmethod
    def green(text):  return f"{C.GREEN}{text}{C.RESET}"
    @staticmethod
    def yellow(text): return f"{C.YELLOW}{text}{C.RESET}"
    @staticmethod
    def red(text):    return f"{C.RED}{text}{C.RESET}"
    @staticmethod
    def cyan(text):   return f"{C.CYAN}{text}{C.RESET}"
    @staticmethod
    def bold(text):   return f"{C.BOLD}{text}{C.RESET}"


# ── 헬퍼 함수 ────────────────────────────────────────────────────────────────

def get_yesterday_kst() -> str:
    """KST 기준 어제 날짜 문자열 (YYYY-MM-DD) 반환"""
    kst = pytz.timezone("Asia/Seoul")
    yesterday = datetime.now(kst) - timedelta(days=1)
    return yesterday.strftime("%Y-%m-%d")


def fetch_supabase_data(date: str) -> dict:
    """Supabase 3개 플랫폼 테이블에서 ad_code별 SUM 조회"""
    queries = {
        "meta": (
            "SELECT ad_code, SUM(spend) as total_spend, date "
            "FROM ad_performance.meta_daily_perform "
            "WHERE date = %s AND ad_code IS NOT NULL AND ad_code != '' "
            "GROUP BY ad_code, date"
        ),
        "google": (
            "SELECT ad_code, SUM(cost) as total_spend, date "
            "FROM ad_performance.google_daily_perform "
            "WHERE date = %s AND ad_code IS NOT NULL AND ad_code != '' "
            "GROUP BY ad_code, date"
        ),
        "tiktok": (
            "SELECT ad_code, SUM(spend) as total_spend, date "
            "FROM ad_performance.tiktok_daily_perform "
            "WHERE date = %s AND ad_code IS NOT NULL AND ad_code != '' "
            "GROUP BY ad_code, date"
        ),
    }

    result = {}
    try:
        conn = get_supabase_connection()
        cur = conn.cursor()

        for platform, sql in queries.items():
            cur.execute(sql, (date,))
            rows = cur.fetchall()
            result[platform] = [
                {"ad_code": row[0], "total_spend": float(row[1] or 0), "date": str(row[2]), "platform": platform}
                for row in rows
            ]

        cur.close()
        conn.close()
    except Exception as e:
        logger.error(f"[{date}] Supabase 조회 실패: {e}")
        raise

    return result


def resolve_mappings(mysql_conn, all_rows: list) -> tuple[list, list]:
    """ad_code → url_code_setting 매핑 수행 (IN 쿼리로 한 번에 조회), (matched, unmatched) 반환"""
    if not all_rows:
        return [], []

    matched = []
    unmatched = []

    # 고유 ad_code 목록 추출
    ad_codes = list({row["ad_code"] for row in all_rows})

    # IN 쿼리로 한 번에 매핑 조회
    placeholders = ", ".join(["%s"] * len(ad_codes))
    cur = mysql_conn.cursor()
    cur.execute(
        f"SELECT u.id, u.ad_title, u.hospital_name_id, h.name as hospital_display_name "
        f"FROM url_code_setting u "
        f"LEFT JOIN hospital_name h ON h.id = u.hospital_name_id "
        f"WHERE u.ad_title IN ({placeholders})",
        ad_codes
    )
    # ad_title 기준 dict로 변환 (중복 시 첫 번째 사용)
    mapping_dict = {}
    for m in cur.fetchall():
        if m["ad_title"] not in mapping_dict:
            mapping_dict[m["ad_title"]] = m
    cur.close()

    # 매핑 결과 분류
    for row in all_rows:
        ad_code = row["ad_code"]
        mapping = mapping_dict.get(ad_code)

        if mapping:
            matched.append({
                "url_code_setting_id": mapping["id"],
                "hospital_name_id": mapping["hospital_name_id"],
                "hospital_display_name": mapping["hospital_display_name"],
                "ad_spend": int(round(row["total_spend"])),
                "spend_date": row["date"],
                "platform": row["platform"],
                "ad_code": ad_code,
            })
        else:
            unmatched.append({
                "ad_code": ad_code,
                "spend": int(round(row["total_spend"])),
                "platform": row["platform"],
                "date": row["date"],
            })

    return matched, unmatched


def delete_for_date(mysql_conn, date: str) -> tuple[int, int]:
    """
    지정 날짜의 기존 데이터를 삭제한다.
    - ad_spending: user_id=85(자동 동기화 행)만 삭제하여 수동 입력 행 보호
    - ad_sync_unmapped: 해당 날짜 전체 삭제 (전용 테이블)
    반환: (ad_spending 삭제 건수, ad_sync_unmapped 삭제 건수)
    """
    cur = mysql_conn.cursor()
    cur.execute(
        "DELETE FROM ad_spending WHERE user_id = 85 AND spend_date = %s",
        (date,)
    )
    deleted_spending = cur.rowcount
    cur.execute(
        "DELETE FROM ad_sync_unmapped WHERE date = %s",
        (date,)
    )
    deleted_unmapped = cur.rowcount
    cur.close()
    return deleted_spending, deleted_unmapped


def batch_insert_matched(mysql_conn, matched: list) -> int:
    """ad_spending 테이블에 batch INSERT (executemany)"""
    if not matched:
        return 0

    sql = (
        "INSERT INTO ad_spending "
        "(user_id, url_code_setting_id, ad_spend, spend_date, hospital_name_id, hospital_display_name) "
        "VALUES (%s, %s, %s, %s, %s, %s)"
    )
    params = [
        (
            85,
            row["url_code_setting_id"],
            row["ad_spend"],
            row["spend_date"],
            row["hospital_name_id"],
            row["hospital_display_name"],
        )
        for row in matched
    ]

    cur = mysql_conn.cursor()
    cur.executemany(sql, params)
    cur.close()
    return len(params)


def batch_insert_unmatched(mysql_conn, unmatched: list) -> int:
    """ad_sync_unmapped 테이블에 batch INSERT (executemany)"""
    if not unmatched:
        return 0

    sql = (
        "INSERT INTO ad_sync_unmapped "
        "(ad_code, spend, platform, date) "
        "VALUES (%s, %s, %s, %s)"
    )
    params = [
        (
            row["ad_code"],
            row["spend"],
            row["platform"],
            row["date"],
        )
        for row in unmatched
    ]

    cur = mysql_conn.cursor()
    cur.executemany(sql, params)
    cur.close()
    return len(params)


# ── 메인 오케스트레이션 ───────────────────────────────────────────────────────

def main(target_date: str = None):
    start_time = time.time()

    date = target_date if target_date else get_yesterday_kst()

    logger.info(f"[{date}] adcost sync 시작")

    # 1. Supabase 조회
    platform_data = fetch_supabase_data(date)
    all_rows = platform_data["meta"] + platform_data["google"] + platform_data["tiktok"]

    # 2. MySQL 매핑 + INSERT
    mysql_conn = get_mysql_connection()

    matched, unmatched = resolve_mappings(mysql_conn, all_rows)

    mysql_conn.begin()
    try:
        deleted_spending, deleted_unmapped = delete_for_date(mysql_conn, date)
        logger.info(
            f"[{date}] DELETE 완료: ad_spending {deleted_spending}건 / "
            f"ad_sync_unmapped {deleted_unmapped}건"
        )
        inserted_matched   = batch_insert_matched(mysql_conn, matched)
        inserted_unmatched = batch_insert_unmatched(mysql_conn, unmatched)
        mysql_conn.commit()
    except Exception as e:
        mysql_conn.rollback()
        logger.error(f"[{date}] MySQL DELETE→INSERT 실패, rollback 완료: {e}")
        raise
    finally:
        mysql_conn.close()

    elapsed = round(time.time() - start_time, 1)

    logger.info(f"[{date}] 성공: {inserted_matched}건 / 미매핑: {inserted_unmatched}건 / {elapsed}s")

    return {
        "target_date": date,
        "matched": inserted_matched,
        "unmatched": inserted_unmatched,
        "elapsed_seconds": elapsed,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="adcost Daily Sync: Supabase → MySQL")
    parser.add_argument("--date", type=str, default=None, help="동기화 날짜 (YYYY-MM-DD). 기본값: 어제(KST)")
    args = parser.parse_args()

    main(target_date=args.date)
