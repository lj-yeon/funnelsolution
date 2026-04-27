import argparse
import json
import logging
import os
import sys
import time
from datetime import datetime, timedelta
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
    log_file = os.path.join(log_dir, "daily_sync_google.log")

    formatter = logging.Formatter("%(asctime)s [%(levelname)s] %(message)s")

    file_handler = RotatingFileHandler(log_file, maxBytes=10 * 1024 * 1024, backupCount=30)
    file_handler.setFormatter(formatter)

    console_handler = logging.StreamHandler()
    console_handler.setFormatter(formatter)

    logger = logging.getLogger("daily_sync_google")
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


def extract_utm_content(url: str) -> str:
    """URL에서 utm_content 추출"""
    if not url:
        return None
    import re
    match = re.search(r'utm_content=([^&]+)', url)
    return match.group(1) if match else None


def fetch_ads_data(client, customer_id: str, account_name: str, date: str) -> tuple[list[dict], bool, str]:
    """
    Google Ads API로 광고 데이터 수집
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
                ad_group.id,
                ad_group.name,
                ad_group.status,
                ad_group_ad.ad.id,
                ad_group_ad.ad.name,
                ad_group_ad.ad.type,
                ad_group_ad.status,
                ad_group_ad.ad.final_urls,
                metrics.impressions,
                metrics.clicks,
                metrics.interactions,
                metrics.conversions,
                metrics.cost_micros,
                metrics.ctr,
                metrics.average_cpc,
                metrics.conversions_value,
                metrics.conversions_from_interactions_rate,
                metrics.cost_per_conversion,
                metrics.value_per_conversion,
                metrics.all_conversions,
                metrics.all_conversions_value,
                metrics.all_conversions_from_interactions_rate,
                metrics.cross_device_conversions,
                metrics.view_through_conversions,
                metrics.engagement_rate,
                metrics.engagements,
                metrics.interaction_rate
            FROM ad_group_ad
            WHERE segments.date = '{date}'
            ORDER BY segments.date, campaign.id, ad_group.id, ad_group_ad.ad.id
        """

        response = service.search(customer_id=customer_id, query=query)

        records = []
        for row in response:
            c = row.campaign
            ag = row.ad_group
            ad = row.ad_group_ad
            m = row.metrics
            s = row.segments

            ad_type = ad.ad.type_.name
            final_url = ad.ad.final_urls[0] if ad.ad.final_urls else None

            # final_url의 utm_content 우선, 없으면 ad.ad.name
            ad_code = None
            if final_url:
                ad_code = extract_utm_content(final_url)
            if not ad_code:
                ad_code = ad.ad.name

            records.append({
                "account_id": customer_id,
                "account_name": account_name,
                "date": s.date,
                "campaign_id": str(c.id),
                "campaign_name": c.name,
                "campaign_status": c.status.name,
                "ad_group_id": str(ag.id),
                "ad_group_name": ag.name,
                "ad_group_status": ag.status.name,
                "ad_id": str(ad.ad.id),
                "ad_code": ad_code,
                "ad_type": ad_type,
                "ad_status": ad.status.name,
                "final_url": final_url,
                "impressions": m.impressions,
                "clicks": m.clicks,
                "interactions": m.interactions,
                "conversions": round(m.conversions, 2),
                "cost": round(m.cost_micros / 1_000_000, 2),
                "ctr": round(m.ctr, 4),
                "interaction_rate": round(m.interaction_rate, 4),
                "engagement_rate": round(m.engagement_rate, 4),
                "conversions_from_interactions_rate": round(m.conversions_from_interactions_rate, 4),
                "all_conversions_from_interactions_rate": round(m.all_conversions_from_interactions_rate, 4),
                "average_cpc": round(m.average_cpc / 1_000_000, 2),
                "cost_per_conversion": round(m.cost_per_conversion / 1_000_000, 2) if m.cost_per_conversion > 0 else 0,
                "conversions_value": round(m.conversions_value, 2),
                "value_per_conversion": round(m.value_per_conversion, 2),
                "all_conversions": round(m.all_conversions, 2),
                "all_conversions_value": round(m.all_conversions_value, 2),
                "cross_device_conversions": round(m.cross_device_conversions, 2),
                "view_through_conversions": round(m.view_through_conversions, 2),
                "engagements": m.engagements,
            })

        return records, True, ""

    except GoogleAdsException as e:
        error_msg = f"API Error: {e.failure.errors[0].message if e.failure.errors else str(e)}"
        logger.error(f"[{customer_id}] {error_msg}")
        return [], False, error_msg
    except Exception as e:
        logger.error(f"[{customer_id}] {str(e)}")
        return [], False, str(e)


def fetch_asset_data(client, customer_id: str, account_name: str, date: str) -> tuple[list[dict], bool, str]:
    """Google Ads API로 에셋그룹(PMAX) 데이터 수집"""
    try:
        service = client.get_service("GoogleAdsService")

        query = f"""
            SELECT
                segments.date,
                campaign.id,
                campaign.name,
                campaign.status,
                asset_group.id,
                asset_group.name,
                asset_group.status,
                asset_group.final_urls,
                metrics.impressions,
                metrics.clicks,
                metrics.interactions,
                metrics.conversions,
                metrics.cost_micros,
                metrics.ctr,
                metrics.average_cpc,
                metrics.conversions_value,
                metrics.conversions_from_interactions_rate,
                metrics.cost_per_conversion,
                metrics.value_per_conversion,
                metrics.all_conversions,
                metrics.all_conversions_value,
                metrics.all_conversions_from_interactions_rate,
                metrics.cross_device_conversions,
                metrics.view_through_conversions,
                metrics.engagement_rate,
                metrics.engagements,
                metrics.interaction_rate
            FROM asset_group
            WHERE segments.date = '{date}'
            ORDER BY segments.date, campaign.id, asset_group.id
        """

        response = service.search(customer_id=customer_id, query=query)

        records = []
        for row in response:
            c = row.campaign
            ag = row.asset_group
            m = row.metrics
            s = row.segments

            final_url = ag.final_urls[0] if ag.final_urls else None

            ad_code = None
            if final_url:
                ad_code = extract_utm_content(final_url)
            if not ad_code:
                ad_code = ag.name

            records.append({
                "account_id": customer_id,
                "account_name": account_name,
                "date": s.date,
                "campaign_id": str(c.id),
                "campaign_name": c.name,
                "campaign_status": c.status.name,
                "ad_group_id": str(ag.id),
                "ad_group_name": ag.name,
                "ad_group_status": ag.status.name,
                "ad_id": str(ag.id),
                "ad_code": ad_code,
                "ad_type": "ASSET_GROUP",
                "ad_status": ag.status.name,
                "final_url": final_url,
                "impressions": m.impressions,
                "clicks": m.clicks,
                "interactions": m.interactions,
                "conversions": round(m.conversions, 2),
                "cost": round(m.cost_micros / 1_000_000, 2),
                "ctr": round(m.ctr, 4),
                "interaction_rate": round(m.interaction_rate, 4),
                "engagement_rate": round(m.engagement_rate, 4),
                "conversions_from_interactions_rate": round(m.conversions_from_interactions_rate, 4),
                "all_conversions_from_interactions_rate": round(m.all_conversions_from_interactions_rate, 4),
                "average_cpc": round(m.average_cpc / 1_000_000, 2),
                "cost_per_conversion": round(m.cost_per_conversion / 1_000_000, 2) if m.cost_per_conversion > 0 else 0,
                "conversions_value": round(m.conversions_value, 2),
                "value_per_conversion": round(m.value_per_conversion, 2),
                "all_conversions": round(m.all_conversions, 2),
                "all_conversions_value": round(m.all_conversions_value, 2),
                "cross_device_conversions": round(m.cross_device_conversions, 2),
                "view_through_conversions": round(m.view_through_conversions, 2),
                "engagements": m.engagements,
            })

        return records, True, ""

    except GoogleAdsException as e:
        error_msg = f"Asset API Error: {e.failure.errors[0].message if e.failure.errors else str(e)}"
        logger.error(f"[{customer_id}] {error_msg}")
        return [], False, error_msg
    except Exception as e:
        logger.error(f"[{customer_id}] Asset error: {str(e)}")
        return [], False, str(e)


def upsert_daily_perform(records: list[dict]) -> int:
    """COPY를 사용한 bulk upsert"""
    if not records:
        return 0

    cols = [
        "account_id", "account_name", "ad_id", "ad_code", "date",
        "campaign_id", "campaign_name", "campaign_status",
        "ad_group_id", "ad_group_name", "ad_group_status",
        "ad_type", "ad_status", "final_url",
        "impressions", "clicks", "interactions", "conversions", "cost",
        "ctr", "interaction_rate", "engagement_rate",
        "conversions_from_interactions_rate", "all_conversions_from_interactions_rate",
        "average_cpc", "cost_per_conversion", "conversions_value", "value_per_conversion",
        "all_conversions", "all_conversions_value", "cross_device_conversions",
        "view_through_conversions", "engagements"
    ]

    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("""
        CREATE TEMP TABLE tmp_google_daily (
            LIKE ad_performance.google_daily_perform INCLUDING DEFAULTS
        ) ON COMMIT DROP
    """)

    buffer = StringIO()
    for r in records:
        line = "\t".join(escape(r.get(col)) for col in cols)
        buffer.write(line + "\n")
    buffer.seek(0)

    cursor.copy_from(buffer, "tmp_google_daily", columns=cols)

    cursor.execute(f"""
        INSERT INTO ad_performance.google_daily_perform ({','.join(cols)})
        SELECT {','.join(cols)} FROM tmp_google_daily
        ON CONFLICT (account_id, ad_id, date) DO UPDATE SET
            {','.join(f'{c}=EXCLUDED.{c}' for c in cols if c not in ('account_id', 'ad_id', 'date'))}
    """)

    count = cursor.rowcount
    conn.commit()
    cursor.close()
    conn.close()
    return count


def get_yesterday_kst() -> str:
    now = datetime.now(KST)
    yesterday = now - timedelta(days=1)
    return yesterday.strftime("%Y-%m-%d")


def main(target_date: str = None):
    date = target_date or get_yesterday_kst()
    start_time = datetime.now()

    print(f"\n{C.BOLD}[{start_time}] Google Ads Daily Sync Starting{C.RESET}")
    print(f"Target date: {C.YELLOW}{date}{C.RESET}")
    logger.info(f"Daily sync started for date: {date}")

    load_dotenv()
    accounts = get_all_google_accounts()
    print(f"Accounts: {C.CYAN}{len(accounts)}{C.RESET}\n")

    results = []
    for account in accounts:
        customer_id = account["customer_id"]
        account_name = account["account_name"]

        try:
            client = GoogleAdsClient.load_from_dict(account["credentials"])
            client.login_customer_id = account["parent_id"]
        except Exception as e:
            error_msg = str(e)
            if "invalid_grant" in error_msg or "Token has been expired" in error_msg:
                logger.error(f"[{customer_id}] Refresh token expired or revoked: {error_msg}")
            else:
                logger.error(f"[{customer_id}] Client init failed: {error_msg}")
            results.append({"success": False, "account_id": customer_id, "error": error_msg})
            print(f"  {C.RED}[FAIL]{C.RESET} {C.CYAN}{customer_id} - {account_name}{C.RESET}: {error_msg}")
            time.sleep(0.5)
            continue

        # 광고 데이터 수집
        ads_records, ads_success, ads_error = fetch_ads_data(client, customer_id, account_name, date)

        # 에셋그룹 데이터 수집
        asset_records, asset_success, asset_error = fetch_asset_data(client, customer_id, account_name, date)

        if not ads_success and not asset_success:
            results.append({"success": False, "account_id": customer_id, "error": f"{ads_error} | {asset_error}"})
            print(f"  {C.RED}[FAIL]{C.RESET} {C.CYAN}{customer_id} - {account_name}{C.RESET}: {ads_error} | {asset_error}")
            logger.error(f"[{customer_id}] Failed: {ads_error} | {asset_error}")
            time.sleep(0.5)
            continue

        records = ads_records + asset_records

        if not ads_success:
            logger.warning(f"[{customer_id}] Ads failed: {ads_error}, but asset OK")
        if not asset_success:
            logger.warning(f"[{customer_id}] Asset failed: {asset_error}, but ads OK")

        ads_count = len(ads_records)
        asset_count = len(asset_records)
        results.append({"success": True, "account_id": customer_id, "count": len(records), "rows": records})
        print(f"  {C.GREEN}[OK]{C.RESET} {C.CYAN}{customer_id} - {account_name}{C.RESET}: {ads_count} ads + {asset_count} assets")
        logger.info(f"[{customer_id}] Success: {ads_count} ads + {asset_count} assets")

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
        total_upserted = upsert_daily_perform(all_rows)

    elapsed = (datetime.now() - start_time).total_seconds()

    print(f"\n{C.BOLD}=== COMPLETE ==={C.RESET}")
    print(f"Date: {C.YELLOW}{date}{C.RESET}")
    print(f"Success: {C.GREEN}{success_count}{C.RESET} / Failed: {C.RED}{failed_count}{C.RESET}")
    print(f"Total ads: {C.GREEN}{total_records}{C.RESET} / Upserted: {C.GREEN}{total_upserted}{C.RESET}")
    print(f"Elapsed: {C.YELLOW}{elapsed:.1f}s{C.RESET}\n")

    logger.info(f"Daily sync complete. Date: {date}, Success: {success_count}, Failed: {failed_count}, Records: {total_records}, Upserted: {total_upserted}")

    if failed_count > 0:
        sys.exit(1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Daily Google Ads Data Sync")
    parser.add_argument("--date", help="Target date (YYYY-MM-DD), default: yesterday KST")
    args = parser.parse_args()
    main(args.date)
