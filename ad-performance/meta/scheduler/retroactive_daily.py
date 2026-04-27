import argparse
import json
import logging
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta
from io import StringIO
from logging.handlers import RotatingFileHandler

import psycopg2
import pytz
import requests
from dotenv import load_dotenv


class C:
    RESET = "\033[0m"
    BOLD = "\033[1m"
    RED = "\033[91m"
    GREEN = "\033[92m"
    YELLOW = "\033[93m"
    CYAN = "\033[96m"
    GRAY = "\033[90m"


KST = pytz.timezone("Asia/Seoul")
API_URL = "https://graph.facebook.com/v21.0"
FIELDS = "ad_id,ad_name,campaign_id,campaign_name,adset_id,adset_name,date_start,impressions,clicks,spend,ctr,cpc,cpm,reach,frequency,actions,conversions,cost_per_action_type,action_values"
BATCH_DAYS = 5
MAX_RETRIES = 3
RETRY_DELAYS = [5, 15, 30]


def setup_logging():
    log_dir = os.path.join(os.path.dirname(__file__), "..", "logs")
    os.makedirs(log_dir, exist_ok=True)
    log_file = os.path.join(log_dir, "retroactive_daily.log")

    formatter = logging.Formatter("%(asctime)s [%(levelname)s] %(message)s")

    file_handler = RotatingFileHandler(log_file, maxBytes=10 * 1024 * 1024, backupCount=30)
    file_handler.setFormatter(formatter)

    console_handler = logging.StreamHandler()
    console_handler.setFormatter(formatter)

    logger = logging.getLogger("retroactive_daily")
    logger.setLevel(logging.INFO)
    logger.addHandler(file_handler)
    logger.addHandler(console_handler)

    return logger


logger = setup_logging()


def get_db_connection():
    load_dotenv()
    return psycopg2.connect(
        host=os.environ["DB_HOST"],
        port=os.environ["DB_PORT"],
        dbname=os.environ["DB_NAME"],
        user=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"],
    )


def get_all_accounts() -> list[dict]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT meta_api_account_id, account_name, token
        FROM ad_performance.meta_child_tokens
        WHERE token IS NOT NULL
        ORDER BY meta_api_account_id
    """)
    rows = cursor.fetchall()
    cursor.close()
    conn.close()
    return [{"account_id": row[0], "account_name": row[1], "token": row[2]} for row in rows]


def escape(value) -> str:
    if value is None:
        return "\\N"
    if isinstance(value, (dict, list)):
        return json.dumps(value, ensure_ascii=False).replace("\\", "\\\\").replace("\t", "\\t").replace("\n", "\\n")
    return str(value).replace("\\", "\\\\").replace("\t", "\\t").replace("\n", "\\n")


def upsert_daily_perform(rows: list[dict]) -> int:
    if not rows:
        return 0
    cols = list(rows[0].keys())
    buffer = StringIO()
    for row in rows:
        buffer.write("\t".join(escape(row[c]) for c in cols) + "\n")
    buffer.seek(0)

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("CREATE TEMP TABLE tmp (LIKE ad_performance.meta_daily_perform INCLUDING DEFAULTS) ON COMMIT DROP")
    cursor.copy_from(buffer, "tmp", columns=cols)
    cursor.execute(f"""
        INSERT INTO ad_performance.meta_daily_perform ({','.join(cols)})
        SELECT DISTINCT ON (account_id, ad_id, date) {','.join(cols)} FROM tmp
        ON CONFLICT (account_id, ad_id, date) DO UPDATE SET
            {','.join(f'{c}=EXCLUDED.{c}' for c in cols if c not in ('account_id','ad_id','date'))}
    """)
    count = cursor.rowcount
    conn.commit()
    cursor.close()
    conn.close()
    return count


def fetch_batch_with_retry(account: dict, frdate: str, todate: str) -> dict:
    account_id = account["account_id"]

    for attempt in range(MAX_RETRIES):
        try:
            params = {
                "access_token": account["token"],
                "level": "ad",
                "time_range": json.dumps({"since": frdate, "until": todate}),
                "time_increment": 1,
                "fields": FIELDS,
                "limit": 500,
            }

            all_data = []
            url = f"{API_URL}/{account_id}/insights"
            while url:
                result = requests.get(url, params=params, timeout=30).json()
                if "error" in result:
                    raise Exception(result["error"].get("message", "Unknown API error"))
                all_data.extend(result.get("data", []))
                url = result.get("paging", {}).get("next")
                params = None

            rows = [{
                "account_id": account_id,
                "account_name": account["account_name"],
                "ad_id": r.get("ad_id"),
                "ad_code": r.get("ad_name"),
                "date": r.get("date_start"),
                "campaign_id": r.get("campaign_id"),
                "campaign_name": r.get("campaign_name"),
                "adset_id": r.get("adset_id"),
                "adset_name": r.get("adset_name"),
                "impressions": int(r.get("impressions", 0)),
                "clicks": int(r.get("clicks", 0)),
                "ctr": float(r.get("ctr", 0)),
                "spend": float(r.get("spend", 0)),
                "cpc": float(r.get("cpc", 0)) if r.get("cpc") else None,
                "cpm": float(r.get("cpm", 0)) if r.get("cpm") else None,
                "reach": int(r.get("reach", 0)),
                "frequency": float(r.get("frequency", 0)) if r.get("frequency") else None,
                "actions": r.get("actions"),
                "conversions": r.get("conversions"),
                "cost_per_action_type": r.get("cost_per_action_type"),
                "action_values": r.get("action_values"),
            } for r in all_data]

            upserted = upsert_daily_perform(rows) if rows else 0
            return {"success": True, "count": len(all_data), "upserted": upserted}

        except Exception as e:
            if attempt < MAX_RETRIES - 1:
                delay = RETRY_DELAYS[attempt]
                logger.warning(f"[{account_id}] {frdate}~{todate} attempt {attempt+1} failed: {e}. Retrying in {delay}s...")
                time.sleep(delay)
            else:
                logger.error(f"[{account_id}] {frdate}~{todate} all {MAX_RETRIES} attempts failed: {e}")
                return {"success": False, "error": str(e), "count": 0}


def process_account(account: dict, start_date: datetime, end_date: datetime) -> dict:
    account_id = account["account_id"]
    total_records = 0
    failed = False

    print(f"  {C.CYAN}[{account_id}]{C.RESET} 시작")
    logger.info(f"[{account_id}] Processing {start_date.strftime('%Y-%m-%d')} ~ {end_date.strftime('%Y-%m-%d')}")

    current = start_date
    while current <= end_date:
        batch_end = current + timedelta(days=BATCH_DAYS - 1)
        if batch_end > end_date:
            batch_end = end_date

        frdate = current.strftime("%Y-%m-%d")
        todate = batch_end.strftime("%Y-%m-%d")

        print(f"    {C.GRAY}[{account_id}] {frdate} ~ {todate} 조회중...{C.RESET}")

        result = fetch_batch_with_retry(account, frdate, todate)

        if not result["success"]:
            print(f"    {C.RED}[{account_id}] 에러: {result['error']}{C.RESET}")
            failed = True
            break

        count = result["count"]
        total_records += count

        if count == 0:
            print(f"    {C.YELLOW}[{account_id}] {frdate} ~ {todate}: 데이터 없음{C.RESET}")
        else:
            print(f"    {C.GREEN}[{account_id}] {frdate} ~ {todate}: {count}건 upsert{C.RESET}")

        current = batch_end + timedelta(days=1)

    return {"account_id": account_id, "total_records": total_records, "success": not failed}


def main(days: int, workers: int):
    start_time = datetime.now()
    now_kst = datetime.now(KST)
    end_date = (now_kst - timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0, tzinfo=None)
    start_date = (now_kst - timedelta(days=days)).replace(hour=0, minute=0, second=0, microsecond=0, tzinfo=None)

    accounts = get_all_accounts()

    print(f"\n{C.BOLD}=== Meta Daily Retroactive Sync ==={C.RESET}")
    print(f"기간: {C.YELLOW}{start_date.strftime('%Y-%m-%d')}{C.RESET} ~ {C.YELLOW}{end_date.strftime('%Y-%m-%d')}{C.RESET} ({C.CYAN}{days}일{C.RESET})")
    print(f"계정: {C.CYAN}{len(accounts)}개{C.RESET} | 스레드: {C.YELLOW}{workers}{C.RESET} | 배치: {C.YELLOW}{BATCH_DAYS}일{C.RESET}")
    print("-" * 60)

    logger.info(f"Retroactive sync started. Period: {start_date.strftime('%Y-%m-%d')} ~ {end_date.strftime('%Y-%m-%d')}, Days: {days}, Accounts: {len(accounts)}, Workers: {workers}")

    results = []
    with ThreadPoolExecutor(max_workers=workers) as executor:
        futures = {
            executor.submit(process_account, acc, start_date, end_date): acc
            for acc in accounts
        }
        for future in as_completed(futures):
            result = future.result()
            results.append(result)
            if result["success"]:
                print(f"  {C.GREEN}[완료]{C.RESET} {C.CYAN}{result['account_id']}{C.RESET}: {C.BOLD}{result['total_records']:,}건{C.RESET}")
                logger.info(f"[{result['account_id']}] Complete: {result['total_records']} records")
            else:
                print(f"  {C.RED}[실패]{C.RESET} {C.CYAN}{result['account_id']}{C.RESET}: {C.BOLD}{result['total_records']:,}건{C.RESET}")
                logger.error(f"[{result['account_id']}] Failed after {result['total_records']} records")

    success_count = sum(1 for r in results if r["success"])
    failed_count = sum(1 for r in results if not r["success"])
    total_records = sum(r["total_records"] for r in results)
    elapsed = (datetime.now() - start_time).total_seconds()

    print("-" * 60)
    print(f"기간: {C.YELLOW}{start_date.strftime('%Y-%m-%d')} ~ {end_date.strftime('%Y-%m-%d')}{C.RESET}")
    print(f"계정: {C.GREEN}{success_count}{C.RESET} 성공 / {C.RED}{failed_count}{C.RESET} 실패")
    print(f"총 레코드: {C.GREEN}{total_records:,}건{C.RESET}")
    print(f"소요 시간: {C.YELLOW}{elapsed:.1f}초{C.RESET}\n")

    logger.info(f"Retroactive sync complete. Success: {success_count}, Failed: {failed_count}, Records: {total_records}, Elapsed: {elapsed:.1f}s")

    if failed_count > 0:
        sys.exit(1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Meta Daily Retroactive Sync - 최근 N일 데이터 UPSERT")
    parser.add_argument("--days", type=int, default=28, help="조회 기간 (기본: 28일)")
    parser.add_argument("--workers", type=int, default=5, help="동시 계정 처리 수 (기본: 5)")
    args = parser.parse_args()

    main(args.days, args.workers)
