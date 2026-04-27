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
MAX_RETRIES = 3
RETRY_DELAYS = [60, 180, 600]


def setup_logging():
    log_dir = os.path.join(os.path.dirname(__file__), "..", "logs")
    os.makedirs(log_dir, exist_ok=True)
    log_file = os.path.join(log_dir, "daily_sync.log")

    formatter = logging.Formatter("%(asctime)s [%(levelname)s] %(message)s")

    file_handler = RotatingFileHandler(log_file, maxBytes=10 * 1024 * 1024, backupCount=30)
    file_handler.setFormatter(formatter)

    console_handler = logging.StreamHandler()
    console_handler.setFormatter(formatter)

    error_log_file = os.path.join(log_dir, "error.log")
    error_file_handler = RotatingFileHandler(error_log_file, maxBytes=5 * 1024 * 1024, backupCount=10)
    error_file_handler.setFormatter(formatter)
    error_file_handler.setLevel(logging.ERROR)

    logger = logging.getLogger("daily_sync")
    logger.setLevel(logging.INFO)
    logger.addHandler(file_handler)
    logger.addHandler(console_handler)
    logger.addHandler(error_file_handler)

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


def fetch_insights(account: dict, date: str) -> list[dict]:
    params = {
        "access_token": account["token"],
        "level": "ad",
        "time_range": json.dumps({"since": date, "until": date}),
        "time_increment": 1,
        "fields": FIELDS,
        "limit": 500,
    }

    all_data = []
    url = f"{API_URL}/{account['account_id']}/insights"
    while url:
        result = requests.get(url, params=params, timeout=30).json()
        if "error" in result:
            raise Exception(result["error"].get("message", "Unknown API error"))
        all_data.extend(result.get("data", []))
        url = result.get("paging", {}).get("next")
        params = None

    return [{
        "account_id": account["account_id"],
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
    try:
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
        return count
    except Exception as e:
        conn.rollback()
        logger.error(f"upsert_daily_perform 실패, rollback 완료: {e}")
        raise
    finally:
        cursor.close()
        conn.close()


def sync_account_with_retry(account: dict, date: str) -> dict:
    account_id = account["account_id"]

    for attempt in range(MAX_RETRIES):
        try:
            rows = fetch_insights(account, date)
            return {"success": True, "account_id": account_id, "count": len(rows), "rows": rows}

        except Exception as e:
            if attempt < MAX_RETRIES - 1:
                delay = RETRY_DELAYS[attempt]
                logger.warning(f"[{account_id}] Attempt {attempt+1} failed: {e}. Retrying in {delay}s...")
                time.sleep(delay)
            else:
                logger.error(f"[{account_id}] All {MAX_RETRIES} attempts failed: {e}")
                return {"success": False, "account_id": account_id, "error": str(e)}


def get_yesterday_kst() -> str:
    now = datetime.now(KST)
    yesterday = now - timedelta(days=1)
    return yesterday.strftime("%Y-%m-%d")


def main(target_date: str = None):
    date = target_date or get_yesterday_kst()
    start_time = datetime.now()

    print(f"\n{C.BOLD}[{start_time}] Meta Daily Sync Starting{C.RESET}")
    print(f"Target date: {C.YELLOW}{date}{C.RESET}")
    logger.info(f"Daily sync started for date: {date}")

    accounts = get_all_accounts()
    print(f"Accounts: {C.CYAN}{len(accounts)}{C.RESET}\n")

    # 1. 병렬 fetch
    results = []
    with ThreadPoolExecutor(max_workers=10) as executor:
        futures = {
            executor.submit(sync_account_with_retry, acc, date): acc
            for acc in accounts
        }
        for future in as_completed(futures):
            result = future.result()
            results.append(result)
            if result["success"]:
                print(f"  {C.GREEN}[OK]{C.RESET} {C.CYAN}{result['account_id']}{C.RESET}: {result['count']} records")
                logger.info(f"[{result['account_id']}] Success: {result['count']} records")
            else:
                print(f"  {C.RED}[FAIL]{C.RESET} {C.CYAN}{result['account_id']}{C.RESET}: {result['error']}")
                logger.error(f"[{result['account_id']}] Failed: {result['error']}")

    success_count = sum(1 for r in results if r["success"])
    failed_count = sum(1 for r in results if not r["success"])
    total_records = sum(r.get("count", 0) for r in results if r["success"])

    # 2. 전체 데이터 모아서 한 번에 upsert
    all_rows = [row for r in results if r["success"] for row in r.get("rows", [])]
    upserted = upsert_daily_perform(all_rows)

    elapsed = (datetime.now() - start_time).total_seconds()

    print(f"\n{C.BOLD}=== COMPLETE ==={C.RESET}")
    print(f"Date: {C.YELLOW}{date}{C.RESET}")
    print(f"Success: {C.GREEN}{success_count}{C.RESET} / Failed: {C.RED}{failed_count}{C.RESET}")
    print(f"Total records: {C.GREEN}{total_records}{C.RESET} / Upserted: {C.GREEN}{upserted}{C.RESET}")
    print(f"Elapsed: {C.YELLOW}{elapsed:.1f}s{C.RESET}\n")

    logger.info(f"Daily sync complete. Date: {date}, Success: {success_count}, Failed: {failed_count}, Records: {total_records}, Upserted: {upserted}")

    if failed_count > 0:
        logger.error(f"[SYNC FAILED] Date: {date}, Failed accounts: {failed_count}, Errors: {[r['error'] for r in results if not r['success']]}")
        sys.exit(1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Daily Meta Ads Data Sync")
    parser.add_argument("--date", help="Target date (YYYY-MM-DD), default: yesterday KST")
    args = parser.parse_args()
    main(args.date)
