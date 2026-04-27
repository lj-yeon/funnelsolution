import argparse
import json
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta
from io import StringIO

from google.ads.googleads.client import GoogleAdsClient
from google.ads.googleads.errors import GoogleAdsException

from conn import get_db_connection, get_all_google_accounts


class C:
    RESET = "\033[0m"
    BOLD = "\033[1m"
    RED = "\033[91m"
    GREEN = "\033[92m"
    YELLOW = "\033[93m"
    CYAN = "\033[96m"
    GRAY = "\033[90m"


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


def save_to_db(rows: list):
    """데이터를 DB에 저장 (upsert)"""
    if not rows:
        return 0

    cols = list(rows[0].keys())
    buffer = StringIO()
    for row in rows:
        buffer.write("\t".join(escape(row[c]) for c in cols) + "\n")
    buffer.seek(0)

    conn = get_db_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("CREATE TEMP TABLE tmp (LIKE ad_performance.google_daily_perform INCLUDING DEFAULTS) ON COMMIT DROP")
            cur.copy_from(buffer, "tmp", columns=cols)

            # account_id, ad_id, date를 기준으로 upsert
            cur.execute(f"""
                INSERT INTO ad_performance.google_daily_perform ({','.join(cols)})
                SELECT DISTINCT ON (account_id, ad_id, date) {','.join(cols)} FROM tmp
                ON CONFLICT (account_id, ad_id, date) DO UPDATE SET
                    {','.join(f'{c}=EXCLUDED.{c}' for c in cols if c not in ('account_id','ad_id','date'))}
            """)
        conn.commit()
        return len(rows)
    finally:
        conn.close()


def fetch_asset_groups_period(client, customer_id: str, account_name: str, frdate: str, todate: str) -> dict:
    """에셋그룹 성과 데이터 수집"""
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

        rows = []
        for row in response:
            c = row.campaign
            ag = row.asset_group
            m = row.metrics
            s = row.segments

            final_url = ag.final_urls[0] if ag.final_urls else None

            # final_url의 utm_content 우선, 없으면 ag.name
            ad_code = None
            if final_url:
                ad_code = extract_utm_content(final_url)
            if not ad_code:
                ad_code = ag.name

            ad_group_name = ag.name
            if ad_code and ad_code != ag.name:
                ad_group_name = ag.name.replace(ad_code, "").strip()

            rows.append({
                "account_id": customer_id,
                "account_name": account_name,
                "date": s.date,
                "campaign_id": str(c.id),
                "campaign_name": c.name,
                "campaign_status": c.status.name,
                "ad_group_id": str(ag.id),
                "ad_group_name": ad_group_name,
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

        saved = save_to_db(rows) if rows else 0
        return {"success": True, "count": len(rows), "saved": saved}

    except GoogleAdsException as e:
        return {"success": False, "error": f"API Error: {e.failure.errors[0].message if e.failure.errors else str(e)}", "count": 0}
    except Exception as e:
        return {"success": False, "error": str(e), "count": 0}


def process_account(account: dict, end_date: str, batch_days: int) -> dict:
    """계정별 에셋그룹 데이터 수집 (백필)"""
    client = GoogleAdsClient.load_from_dict(account["credentials"])
    client.login_customer_id = account["parent_id"]
    customer_id = account["customer_id"]
    account_name = account["account_name"]
    current_end = datetime.strptime(end_date, "%Y-%m-%d")
    consecutive_empty = 0
    total_records = 0
    earliest_date = None
    latest_date = None

    print(f"  {C.CYAN}[{customer_id} - {account_name}]{C.RESET} 시작")

    while consecutive_empty < 3:
        frdate = (current_end - timedelta(days=batch_days - 1)).strftime("%Y-%m-%d")
        todate = current_end.strftime("%Y-%m-%d")

        print(f"    {C.GRAY}[{customer_id}] {frdate} ~ {todate} 조회중...{C.RESET}")

        # 에셋그룹 데이터 수집
        result = fetch_asset_groups_period(client, customer_id, account_name, frdate, todate)

        if not result["success"]:
            print(f"    {C.RED}[{customer_id}] 에러: {result['error']}{C.RESET}")
            # 에셋그룹 에러는 무시하고 계속 (Performance Max 캠페인이 없을 수 있음)
            consecutive_empty += 1
            current_end -= timedelta(days=batch_days)
            continue

        count = result["count"]
        total_records += count

        if count == 0:
            consecutive_empty += 1
            print(f"    {C.YELLOW}[{customer_id}] {frdate} ~ {todate}: 데이터 없음 (연속 {consecutive_empty}회){C.RESET}")
        else:
            consecutive_empty = 0
            if earliest_date is None:
                latest_date = todate
            earliest_date = frdate
            print(f"    {C.GREEN}[{customer_id}] {frdate} ~ {todate}: {count}건 저장{C.RESET}")

        current_end -= timedelta(days=batch_days)

    return {
        "customer_id": customer_id,
        "account_name": account_name,
        "total_records": total_records,
        "earliest_date": earliest_date,
        "latest_date": latest_date,
    }


def main(end_date: str, workers: int, batch_days: int):
    """메인 실행 함수"""
    start_time = datetime.now()

    from dotenv import load_dotenv
    load_dotenv()

    accounts = get_all_google_accounts()

    print(f"{C.BOLD}=== Google Ads Daily Backfill (에셋그룹) ==={C.RESET}")
    print(f"계정: {C.CYAN}{len(accounts)}개{C.RESET} | 종료일: {C.YELLOW}{end_date}{C.RESET} | 스레드: {C.YELLOW}{workers}{C.RESET} | 배치: {C.YELLOW}{batch_days}일{C.RESET}")
    print("-" * 80)

    results = []
    with ThreadPoolExecutor(max_workers=workers) as ex:
        futures = {ex.submit(process_account, acc, end_date, batch_days): acc for acc in accounts}
        for future in as_completed(futures):
            result = future.result()
            results.append(result)
            date_range = ""
            if result.get('earliest_date') and result.get('latest_date'):
                date_range = f" ({result['earliest_date']} ~ {result['latest_date']})"
            print(f"{C.GREEN}[완료]{C.RESET} {C.CYAN}{result['customer_id']} - {result['account_name']}{C.RESET}: {C.BOLD}{result['total_records']:,}건{C.RESET}{date_range}")

    total = sum(r["total_records"] for r in results)
    elapsed = (datetime.now() - start_time).total_seconds()

    print("-" * 80)
    print(f"계정: {C.CYAN}{len(accounts)}개{C.RESET}")
    print(f"총 레코드: {C.GREEN}{total:,}건{C.RESET}")

    all_earliest = min((r.get('earliest_date') for r in results if r.get('earliest_date')), default=None)
    all_latest = max((r.get('latest_date') for r in results if r.get('latest_date')), default=None)
    if all_earliest and all_latest:
        print(f"수집 기간: {C.CYAN}{all_earliest} ~ {all_latest}{C.RESET}")

    print(f"소요 시간: {C.YELLOW}{elapsed:.1f}초{C.RESET}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Google Ads Daily 에셋그룹 전체 히스토리 수집")
    parser.add_argument("--end-date", required=True, help="종료일 (YYYY-MM-DD)")
    parser.add_argument("--workers", type=int, default=3, help="동시 계정 처리 수 (기본: 3)")
    parser.add_argument("--batch-days", type=int, default=30, help="한 번에 조회할 일수 (기본: 30)")
    args = parser.parse_args()

    main(args.end_date, args.workers, args.batch_days)
