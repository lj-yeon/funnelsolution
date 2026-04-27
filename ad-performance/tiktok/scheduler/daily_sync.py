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


BASE_URL = "https://business-api.tiktok.com/open_api/v1.3"
KST = pytz.timezone("Asia/Seoul")
MAX_RETRIES = 3
RETRY_DELAYS = [5, 15, 30]

METRICS = [
    "impressions", "clicks", "ctr", "spend", "cpc", "cpm",
    "conversion", "conversion_rate", "cost_per_conversion",
    "video_play_actions", "video_watched_2s", "video_watched_6s",
    "video_views_p25", "video_views_p50", "video_views_p75", "video_views_p100",
    "follows", "likes", "comments", "shares",
    "reach", "frequency"
]

DIMENSIONS = ["stat_time_day", "ad_id"]


def setup_logging():
    log_dir = os.path.join(os.path.dirname(__file__), "..", "logs")
    os.makedirs(log_dir, exist_ok=True)
    log_file = os.path.join(log_dir, "daily_sync.log")

    formatter = logging.Formatter("%(asctime)s [%(levelname)s] %(message)s")

    file_handler = RotatingFileHandler(log_file, maxBytes=10 * 1024 * 1024, backupCount=30)
    file_handler.setFormatter(formatter)

    console_handler = logging.StreamHandler()
    console_handler.setFormatter(formatter)

    logger = logging.getLogger("daily_sync")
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
        SELECT tiktok_api_account_id, account_name, access_token
        FROM ad_performance.tiktok_child_tokens
        WHERE access_token IS NOT NULL
        ORDER BY tiktok_api_account_id
    """)
    rows = cursor.fetchall()
    cursor.close()
    conn.close()
    return [{"account_id": row[0], "account_name": row[1], "access_token": row[2]} for row in rows]


def fetch_all_ads(advertiser_id: str, access_token: str) -> dict:
    ad_map = {}
    page = 1

    while True:
        for attempt in range(MAX_RETRIES):
            try:
                response = requests.get(
                    f"{BASE_URL}/ad/get/",
                    headers={"Access-Token": access_token},
                    params={"advertiser_id": advertiser_id, "page": page, "page_size": 1000},
                    timeout=60
                )
                response.raise_for_status()
                result = response.json()

                if result.get("code") == 40100:
                    time.sleep(RETRY_DELAYS[attempt] if attempt < len(RETRY_DELAYS) else 30)
                    continue

                if result.get("code") != 0:
                    raise Exception(f"Ad API Error [{result.get('code')}]: {result.get('message')}")

                data = result.get("data", {})
                ads = data.get("list", [])

                if not ads:
                    return ad_map

                for ad in ads:
                    ad_id = ad.get("ad_id")
                    ad_map[ad_id] = {
                        "campaign_id": ad.get("campaign_id", ""),
                        "campaign_name": ad.get("campaign_name", ""),
                        "adgroup_id": ad.get("adgroup_id", ""),
                        "ad_code": ad.get("ad_name", ""),
                        "adgroup_name": ad.get("adgroup_name", ""),
                    }

                page_info = data.get("page_info", {})
                if page >= page_info.get("total_page", 1):
                    return ad_map

                page += 1
                time.sleep(0.5)
                break

            except requests.exceptions.RequestException as e:
                if attempt < MAX_RETRIES - 1:
                    time.sleep(RETRY_DELAYS[attempt])
                else:
                    raise e

    return ad_map


def fetch_reports(advertiser_id: str, access_token: str, date: str) -> list:
    all_reports = []
    page = 1

    while True:
        for attempt in range(MAX_RETRIES):
            try:
                response = requests.get(
                    f"{BASE_URL}/report/integrated/get/",
                    headers={"Access-Token": access_token},
                    params={
                        "advertiser_id": advertiser_id,
                        "report_type": "BASIC",
                        "data_level": "AUCTION_AD",
                        "dimensions": json.dumps(DIMENSIONS),
                        "metrics": json.dumps(METRICS),
                        "start_date": date,
                        "end_date": date,
                        "page": page,
                        "page_size": 1000
                    },
                    timeout=60
                )
                response.raise_for_status()
                result = response.json()

                if result.get("code") == 40100:
                    time.sleep(RETRY_DELAYS[attempt] if attempt < len(RETRY_DELAYS) else 30)
                    continue

                if result.get("code") != 0:
                    raise Exception(f"Report API Error [{result.get('code')}]: {result.get('message')}")

                data = result.get("data", {})
                reports = data.get("list", [])

                if not reports:
                    return all_reports

                all_reports.extend(reports)

                page_info = data.get("page_info", {})
                if page >= page_info.get("total_page", 1):
                    return all_reports

                page += 1
                time.sleep(0.5)
                break

            except requests.exceptions.RequestException as e:
                if attempt < MAX_RETRIES - 1:
                    time.sleep(RETRY_DELAYS[attempt])
                else:
                    raise e

    return all_reports


def escape(value) -> str:
    if value is None:
        return "\\N"
    return str(value).replace("\\", "\\\\").replace("\t", "\\t").replace("\n", "\\n")


def upsert_daily_perform(records: list[dict]) -> int:
    if not records:
        return 0

    conn = get_db_connection()
    cursor = conn.cursor()

    cols = [
        "account_id", "account_name", "ad_id", "ad_code", "date",
        "campaign_id", "campaign_name", "adgroup_id", "adgroup_name",
        "impressions", "clicks", "ctr", "spend", "cpc", "cpm",
        "conversion", "conversion_rate", "cost_per_conversion",
        "video_play_actions", "video_watched_2s", "video_watched_6s",
        "video_views_p25", "video_views_p50", "video_views_p75", "video_views_p100",
        "follows", "likes", "comments", "shares", "reach", "frequency"
    ]

    try:
        cursor.execute("CREATE TEMP TABLE tmp (LIKE ad_performance.tiktok_daily_perform INCLUDING ALL) ON COMMIT DROP")

        buffer = StringIO()
        for r in records:
            buffer.write("\t".join(escape(r.get(c)) for c in cols) + "\n")
        buffer.seek(0)

        cursor.copy_from(buffer, "tmp", columns=cols)

        non_pk_cols = [c for c in cols if c not in ("account_id", "ad_id", "date")]
        cursor.execute(f"""
            INSERT INTO ad_performance.tiktok_daily_perform ({','.join(cols)})
            SELECT {','.join(cols)} FROM tmp
            ON CONFLICT (account_id, ad_id, date) DO UPDATE SET
                {','.join(f'{c}=EXCLUDED.{c}' for c in non_pk_cols)}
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


def sync_account(account: dict, date: str) -> dict:
    account_id = account["account_id"]
    account_name = account["account_name"]
    access_token = account["access_token"]

    try:
        ad_map = fetch_all_ads(account_id, access_token)
        reports = fetch_reports(account_id, access_token, date)

        records = []
        for r in reports:
            dims = r.get("dimensions", {})
            metrics = r.get("metrics", {})
            ad_id = dims.get("ad_id")
            ad_info = ad_map.get(ad_id, {})

            stat_time = dims.get("stat_time_day", "")
            record_date = stat_time.split(" ")[0] if stat_time else date

            records.append({
                "account_id": account_id,
                "account_name": account_name,
                "ad_id": ad_id,
                "ad_code": ad_info.get("ad_code", ""),
                "date": record_date,
                "campaign_id": ad_info.get("campaign_id", ""),
                "campaign_name": ad_info.get("campaign_name", ""),
                "adgroup_id": ad_info.get("adgroup_id", ""),
                "adgroup_name": ad_info.get("adgroup_name", ""),
                "impressions": int(metrics.get("impressions", 0) or 0),
                "clicks": int(metrics.get("clicks", 0) or 0),
                "ctr": float(metrics.get("ctr", 0) or 0),
                "spend": float(metrics.get("spend", 0) or 0),
                "cpc": float(metrics.get("cpc", 0) or 0),
                "cpm": float(metrics.get("cpm", 0) or 0),
                "conversion": int(metrics.get("conversion", 0) or 0),
                "conversion_rate": float(metrics.get("conversion_rate", 0) or 0),
                "cost_per_conversion": float(metrics.get("cost_per_conversion", 0) or 0),
                "video_play_actions": int(metrics.get("video_play_actions", 0) or 0),
                "video_watched_2s": int(metrics.get("video_watched_2s", 0) or 0),
                "video_watched_6s": int(metrics.get("video_watched_6s", 0) or 0),
                "video_views_p25": int(metrics.get("video_views_p25", 0) or 0),
                "video_views_p50": int(metrics.get("video_views_p50", 0) or 0),
                "video_views_p75": int(metrics.get("video_views_p75", 0) or 0),
                "video_views_p100": int(metrics.get("video_views_p100", 0) or 0),
                "follows": int(metrics.get("follows", 0) or 0),
                "likes": int(metrics.get("likes", 0) or 0),
                "comments": int(metrics.get("comments", 0) or 0),
                "shares": int(metrics.get("shares", 0) or 0),
                "reach": int(metrics.get("reach", 0) or 0),
                "frequency": float(metrics.get("frequency", 0) or 0),
            })

        return {"success": True, "account_id": account_id, "count": len(records), "rows": records}

    except Exception as e:
        logger.error(f"[{account_id}] Error: {e}")
        return {"success": False, "account_id": account_id, "error": str(e)}


def get_yesterday_kst() -> str:
    now = datetime.now(KST)
    yesterday = now - timedelta(days=1)
    return yesterday.strftime("%Y-%m-%d")


def main(target_date: str = None, workers: int = 3):
    date = target_date or get_yesterday_kst()
    start_time = datetime.now()

    print(f"\n{C.BOLD}[{start_time}] TikTok Daily Sync Starting{C.RESET}")
    print(f"Target date: {C.YELLOW}{date}{C.RESET}")
    logger.info(f"Daily sync started for date: {date}")

    accounts = get_all_accounts()
    print(f"Accounts: {C.CYAN}{len(accounts)}{C.RESET} | Workers: {C.YELLOW}{workers}{C.RESET}\n")

    # 1. 병렬 fetch
    results = []
    with ThreadPoolExecutor(max_workers=workers) as executor:
        futures = {executor.submit(sync_account, a, date): a for a in accounts}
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
        sys.exit(1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Daily TikTok Data Sync")
    parser.add_argument("--date", help="Target date (YYYY-MM-DD), default: yesterday KST")
    parser.add_argument("--workers", type=int, default=3, help="Number of workers (default: 3)")
    args = parser.parse_args()
    main(args.date, args.workers)
