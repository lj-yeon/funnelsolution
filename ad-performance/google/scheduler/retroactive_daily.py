import argparse
import json
import logging
import os
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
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
BATCH_DAYS = 5


def setup_logging():
    log_dir = os.path.join(os.path.dirname(__file__), "..", "logs")
    os.makedirs(log_dir, exist_ok=True)
    log_file = os.path.join(log_dir, "retroactive_daily_google.log")

    formatter = logging.Formatter("%(asctime)s [%(levelname)s] %(message)s")

    file_handler = RotatingFileHandler(log_file, maxBytes=10 * 1024 * 1024, backupCount=30)
    file_handler.setFormatter(formatter)

    console_handler = logging.StreamHandler()
    console_handler.setFormatter(formatter)

    logger = logging.getLogger("retroactive_daily_google")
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
    match = re.search(r'utm_content=([^&]+)', url)
    return match.group(1) if match else None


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


def fetch_ads_period(client, customer_id: str, account_name: str, frdate: str, todate: str) -> tuple[list[dict], bool, str]:
    """Google Ads API로 광고 데이터 기간 조회"""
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
            WHERE segments.date BETWEEN '{frdate}' AND '{todate}'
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
        logger.error(f"[{customer_id}] Ads {frdate}~{todate}: {error_msg}")
        return [], False, error_msg
    except Exception as e:
        logger.error(f"[{customer_id}] Ads {frdate}~{todate}: {str(e)}")
        return [], False, str(e)


def fetch_asset_period(client, customer_id: str, account_name: str, frdate: str, todate: str) -> tuple[list[dict], bool, str]:
    """Google Ads API로 에셋그룹(PMAX) 데이터 기간 조회"""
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
            WHERE segments.date BETWEEN '{frdate}' AND '{todate}'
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
        logger.error(f"[{customer_id}] Asset {frdate}~{todate}: {error_msg}")
        return [], False, error_msg
    except Exception as e:
        logger.error(f"[{customer_id}] Asset {frdate}~{todate}: {str(e)}")
        return [], False, str(e)


def process_account(account: dict, start_date: datetime, end_date: datetime) -> dict:
    customer_id = account["customer_id"]
    account_name = account["account_name"]
    all_rows = []
    failed = False

    print(f"  {C.CYAN}[{customer_id}]{C.RESET} {account_name} 시작")
    logger.info(f"[{customer_id}] Processing {start_date.strftime('%Y-%m-%d')} ~ {end_date.strftime('%Y-%m-%d')}")

    client = GoogleAdsClient.load_from_dict(account["credentials"])
    client.login_customer_id = account["parent_id"]

    current = start_date
    while current <= end_date:
        batch_end = current + timedelta(days=BATCH_DAYS - 1)
        if batch_end > end_date:
            batch_end = end_date

        frdate = current.strftime("%Y-%m-%d")
        todate = batch_end.strftime("%Y-%m-%d")

        print(f"    {C.GRAY}[{customer_id}] {frdate} ~ {todate} 조회중...{C.RESET}")

        # 광고 데이터 수집
        ads_records, ads_success, ads_error = fetch_ads_period(client, customer_id, account_name, frdate, todate)

        # 에셋그룹 데이터 수집
        asset_records, asset_success, asset_error = fetch_asset_period(client, customer_id, account_name, frdate, todate)

        # 둘 다 실패한 경우
        if not ads_success and not asset_success:
            print(f"    {C.RED}[{customer_id}] {frdate} ~ {todate}: 에러 - {ads_error} | {asset_error}{C.RESET}")
            logger.error(f"[{customer_id}] {frdate}~{todate} both failed: {ads_error} | {asset_error}")
            failed = True
            current = batch_end + timedelta(days=1)
            continue

        # 한쪽만 실패한 경우 경고
        if not ads_success:
            logger.warning(f"[{customer_id}] {frdate}~{todate} Ads failed: {ads_error}, but asset OK")
        if not asset_success:
            logger.warning(f"[{customer_id}] {frdate}~{todate} Asset failed: {asset_error}, but ads OK")

        records = ads_records + asset_records
        all_rows.extend(records)

        ads_count = len(ads_records)
        asset_count = len(asset_records)

        if ads_count + asset_count == 0:
            print(f"    {C.YELLOW}[{customer_id}] {frdate} ~ {todate}: 데이터 없음{C.RESET}")
        else:
            print(f"    {C.GREEN}[{customer_id}] {frdate} ~ {todate}: {ads_count}건 ads + {asset_count}건 assets 수집{C.RESET}")

        current = batch_end + timedelta(days=1)
        time.sleep(0.5)

    return {
        "account_id": customer_id,
        "account_name": account_name,
        "rows": all_rows,
        "success": not failed,
    }


def main(days: int, workers: int):
    start_time = datetime.now()
    now_kst = datetime.now(KST)
    end_date = (now_kst - timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0, tzinfo=None)
    start_date = (now_kst - timedelta(days=days)).replace(hour=0, minute=0, second=0, microsecond=0, tzinfo=None)

    load_dotenv()
    accounts = get_all_google_accounts()

    print(f"\n{C.BOLD}=== Google Ads Daily Retroactive Sync ==={C.RESET}")
    print(f"기간: {C.YELLOW}{start_date.strftime('%Y-%m-%d')}{C.RESET} ~ {C.YELLOW}{end_date.strftime('%Y-%m-%d')}{C.RESET} ({C.CYAN}{days}일{C.RESET})")
    print(f"계정: {C.CYAN}{len(accounts)}개{C.RESET} | 스레드: {C.YELLOW}{workers}{C.RESET} | 배치: {C.YELLOW}{BATCH_DAYS}일{C.RESET}")
    print("-" * 60)

    logger.info(f"Retroactive sync started. Period: {start_date.strftime('%Y-%m-%d')} ~ {end_date.strftime('%Y-%m-%d')}, Days: {days}, Accounts: {len(accounts)}, Workers: {workers}")

    results = []
    all_rows = []
    with ThreadPoolExecutor(max_workers=workers) as executor:
        futures = {
            executor.submit(process_account, acc, start_date, end_date): acc
            for acc in accounts
        }
        for future in as_completed(futures):
            result = future.result()
            rows = result.pop("rows")
            row_count = len(rows)
            all_rows.extend(rows)
            result["collected"] = row_count
            results.append(result)
            if result["success"]:
                print(f"  {C.GREEN}[완료]{C.RESET} {C.CYAN}{result['account_id']} - {result['account_name']}{C.RESET}: {C.BOLD}{row_count:,}건 수집{C.RESET}")
                logger.info(f"[{result['account_id']}] Complete: {row_count} rows collected")
            else:
                print(f"  {C.RED}[실패]{C.RESET} {C.CYAN}{result['account_id']} - {result['account_name']}{C.RESET}: {C.BOLD}{row_count:,}건 수집{C.RESET}")
                logger.error(f"[{result['account_id']}] Failed after {row_count} rows collected")

    # 전체 1회 배치 UPSERT
    print(f"\n{C.BOLD}--- UPSERT ---{C.RESET}")
    print(f"총 {C.CYAN}{len(all_rows):,}건{C.RESET} upsert 시작...")
    total_upserted = upsert_daily_perform(all_rows)
    print(f"총 {C.GREEN}{total_upserted:,}건{C.RESET} upsert 완료")
    logger.info(f"Batch upsert complete: {total_upserted} rows upserted")

    success_count = sum(1 for r in results if r["success"])
    failed_count = sum(1 for r in results if not r["success"])
    total_records = total_upserted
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
    parser = argparse.ArgumentParser(description="Google Ads Daily Retroactive Sync - 최근 N일 데이터 UPSERT")
    parser.add_argument("--days", type=int, default=28, help="조회 기간 (기본: 28일)")
    parser.add_argument("--workers", type=int, default=3, help="동시 계정 처리 수 (기본: 3)")
    args = parser.parse_args()

    main(args.days, args.workers)
