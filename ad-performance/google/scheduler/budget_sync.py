import argparse
import json
import logging
import os
import sys
import time
from datetime import datetime
from io import StringIO
from logging.handlers import RotatingFileHandler

import pytz
from dotenv import load_dotenv
from google.ads.googleads.client import GoogleAdsClient
from google.ads.googleads.errors import GoogleAdsException

from conn import get_all_google_accounts, get_db_connection


class C:
    RESET = "\033[0m"
    BOLD = "\033[1m"
    RED = "\033[91m"
    GREEN = "\033[92m"
    YELLOW = "\033[93m"
    CYAN = "\033[96m"
    GRAY = "\033[90m"


KST = pytz.timezone("Asia/Seoul")


def setup_logging():
    log_dir = os.path.join(os.path.dirname(__file__), "..", "logs")
    os.makedirs(log_dir, exist_ok=True)
    log_file = os.path.join(log_dir, "budget_sync_google.log")

    formatter = logging.Formatter("%(asctime)s [%(levelname)s] %(message)s")

    file_handler = RotatingFileHandler(log_file, maxBytes=10 * 1024 * 1024, backupCount=30)
    file_handler.setFormatter(formatter)

    console_handler = logging.StreamHandler()
    console_handler.setFormatter(formatter)

    logger = logging.getLogger("budget_sync_google")
    logger.setLevel(logging.INFO)
    logger.addHandler(file_handler)
    logger.addHandler(console_handler)

    return logger


logger = setup_logging()


def escape(value) -> str:
    """PostgreSQL COPY 포맷으로 값 이스케이프"""
    if value is None:
        return "\\N"
    if isinstance(value, (dict, list)):
        return json.dumps(value, ensure_ascii=False).replace("\\", "\\\\").replace("\t", "\\t").replace("\n", "\\n")
    return str(value).replace("\\", "\\\\").replace("\t", "\\t").replace("\n", "\\n")


def fetch_budget_data(client, customer_id: str, account_name: str, date: str) -> tuple[list[dict], bool, str]:
    """
    Google Ads API로 캠페인 예산 데이터 수집
    Returns: (records, success, error_message)
    """
    try:
        service = client.get_service("GoogleAdsService")

        query = f"""
            SELECT
                segments.date,
                campaign.id,
                campaign.name,
                campaign.status,
                campaign_budget.amount_micros,
                campaign_budget.period,
                campaign_budget.type,
                campaign_budget.delivery_method,
                metrics.cost_micros,
                metrics.impressions,
                metrics.clicks,
                metrics.conversions,
                metrics.conversions_value
            FROM campaign
            WHERE segments.date = '{date}'
            ORDER BY segments.date, campaign.id
        """

        response = service.search(customer_id=customer_id, query=query)

        records = []
        for row in response:
            c = row.campaign
            cb = row.campaign_budget
            m = row.metrics
            s = row.segments

            records.append({
                "account_id": customer_id,
                "account_name": account_name,
                "date": s.date,
                "campaign_id": str(c.id),
                "campaign_name": c.name,
                "campaign_status": c.status.name,
                "budget_amount": round(cb.amount_micros / 1_000_000, 2),
                "budget_period": cb.period.name,
                "budget_type": cb.type_.name,
                "delivery_method": cb.delivery_method.name,
                "cost": round(m.cost_micros / 1_000_000, 2),
                "impressions": m.impressions,
                "clicks": m.clicks,
                "conversions": round(m.conversions, 2),
                "conversions_value": round(m.conversions_value, 2),
            })

        return records, True, ""

    except GoogleAdsException as e:
        error_msg = f"API Error: {e.failure.errors[0].message if e.failure.errors else str(e)}"
        logger.error(f"[{customer_id}] {error_msg}")
        return [], False, error_msg
    except Exception as e:
        logger.error(f"[{customer_id}] {str(e)}")
        return [], False, str(e)


def upsert_budget(records: list[dict]) -> int:
    """COPY를 사용한 bulk upsert"""
    if not records:
        return 0

    cols = [
        "account_id", "account_name", "date",
        "campaign_id", "campaign_name", "campaign_status",
        "budget_amount", "budget_period", "budget_type", "delivery_method",
        "cost", "impressions", "clicks", "conversions", "conversions_value"
    ]

    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("""
        CREATE TEMP TABLE tmp_google_budget (
            LIKE ad_performance.google_budget INCLUDING DEFAULTS
        ) ON COMMIT DROP
    """)

    buffer = StringIO()
    for r in records:
        line = "\t".join(escape(r.get(col)) for col in cols)
        buffer.write(line + "\n")
    buffer.seek(0)

    cursor.copy_from(buffer, "tmp_google_budget", columns=cols)

    cursor.execute(f"""
        INSERT INTO ad_performance.google_budget ({','.join(cols)})
        SELECT {','.join(cols)} FROM tmp_google_budget
        ON CONFLICT (account_id, campaign_id, date) DO UPDATE SET
            {','.join(f'{c}=EXCLUDED.{c}' for c in cols if c not in ('account_id', 'campaign_id', 'date'))}
    """)

    count = cursor.rowcount
    conn.commit()
    cursor.close()
    conn.close()
    return count


def get_today_kst() -> str:
    now = datetime.now(KST)
    return now.strftime("%Y-%m-%d")


def main(target_date: str = None):
    date = target_date or get_today_kst()
    start_time = datetime.now(KST)

    print(f"\n{C.BOLD}[{start_time}] Google Ads Budget Sync Starting{C.RESET}")
    print(f"Target date: {C.YELLOW}{date}{C.RESET}")
    logger.info(f"Budget sync started for date: {date}")

    load_dotenv()
    accounts = get_all_google_accounts()
    print(f"Accounts: {C.CYAN}{len(accounts)}{C.RESET}\n")

    results = []
    for account in accounts:
        customer_id = account["customer_id"]
        account_name = account["account_name"]

        client = GoogleAdsClient.load_from_dict(account["credentials"])
        client.login_customer_id = account["parent_id"]

        records, success, error = fetch_budget_data(client, customer_id, account_name, date)

        if not success:
            results.append({"success": False, "account_id": customer_id, "error": error})
            print(f"  {C.RED}[FAIL]{C.RESET} {C.CYAN}{customer_id} - {account_name}{C.RESET}: {error}")
            logger.error(f"[{customer_id}] Failed: {error}")
            time.sleep(0.5)
            continue

        results.append({"success": True, "account_id": customer_id, "count": len(records), "rows": records})
        print(f"  {C.GREEN}[OK]{C.RESET} {C.CYAN}{customer_id} - {account_name}{C.RESET}: {len(records)} campaigns")
        logger.info(f"[{customer_id}] Success: {len(records)} campaigns")

        time.sleep(0.5)

    success_count = sum(1 for r in results if r["success"])
    failed_count = sum(1 for r in results if not r["success"])
    total_records = sum(r.get("count", 0) for r in results if r["success"])

    all_rows = []
    for r in results:
        if r.get("success") and r.get("rows"):
            all_rows.extend(r["rows"])

    total_upserted = 0
    if all_rows:
        total_upserted = upsert_budget(all_rows)

    elapsed = (datetime.now(KST) - start_time).total_seconds()

    print(f"\n{C.BOLD}=== COMPLETE ==={C.RESET}")
    print(f"Date: {C.YELLOW}{date}{C.RESET}")
    print(f"Success: {C.GREEN}{success_count}{C.RESET} / Failed: {C.RED}{failed_count}{C.RESET}")
    print(f"Total campaigns: {C.GREEN}{total_records}{C.RESET} / Upserted: {C.GREEN}{total_upserted}{C.RESET}")
    print(f"Elapsed: {C.YELLOW}{elapsed:.1f}s{C.RESET}\n")

    logger.info(f"Budget sync complete. Date: {date}, Success: {success_count}, Failed: {failed_count}, Records: {total_records}, Upserted: {total_upserted}")

    if failed_count > 0:
        sys.exit(1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Daily Google Ads Budget Sync")
    parser.add_argument("--date", help="Target date (YYYY-MM-DD), default: yesterday KST")
    args = parser.parse_args()
    main(args.date)
