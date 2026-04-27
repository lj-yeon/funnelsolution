import argparse
import logging
from datetime import datetime, timedelta
from logging.handlers import RotatingFileHandler
from pathlib import Path

import psycopg2
import pytz
from dotenv import load_dotenv

from conn import get_db_connection
from daily_sync import main as run_daily_sync

load_dotenv()

# ── 로그 설정 ────────────────────────────────────────────────────────────────

LOG_FILE = Path(__file__).parent.parent / "logs" / "catchup_sync_google.log"
LOG_FILE.parent.mkdir(parents=True, exist_ok=True)

logger = logging.getLogger("google_catchup_sync")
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


# ── 헬퍼 함수 ────────────────────────────────────────────────────────────────

def get_yesterday_kst() -> str:
    """KST 기준 어제 날짜 문자열 (YYYY-MM-DD) 반환"""
    kst = pytz.timezone("Asia/Seoul")
    yesterday = datetime.now(kst) - timedelta(days=1)
    return yesterday.strftime("%Y-%m-%d")


def count_existing_data(date: str) -> int:
    """ad_performance.google_daily_perform 테이블에서 해당 날짜 데이터 count 조회"""
    conn = get_db_connection()
    cur = conn.cursor()
    cur.execute(
        "SELECT COUNT(*) FROM ad_performance.google_daily_perform WHERE date = %s",
        (date,)
    )
    count = cur.fetchone()[0]
    cur.close()
    conn.close()
    return count


# ── 메인 오케스트레이션 ───────────────────────────────────────────────────────

def main(target_date: str = None) -> dict:
    date = target_date if target_date else get_yesterday_kst()

    logger.info(f"[{date}] Google catch-up sync 시작")

    count = count_existing_data(date)

    if count > 0:
        logger.info(f"[{date}] Data already exists for {date}, skip.")
        return {"target_date": date, "skipped": True, "existing_count": count}

    logger.info(f"[{date}] 데이터 없음 ({count}건), daily sync 실행")
    result = run_daily_sync(target_date=date)
    logger.info(f"[{date}] catch-up sync 완료: {result}")

    return {"target_date": date, "skipped": False, "sync_result": result}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Google Ads Catch-up Sync: 어제 데이터 누락 시 재실행")
    parser.add_argument("--date", type=str, default=None, help="동기화 날짜 (YYYY-MM-DD). 기본값: 어제(KST)")
    args = parser.parse_args()

    main(target_date=args.date)
