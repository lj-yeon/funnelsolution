import argparse
import json
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta
from io import StringIO
import requests

from conn import get_db_connection, get_all_accounts, get_account_by_id

BASE_URL = "https://business-api.tiktok.com/open_api/v1.3"
BATCH_DAYS = 30

METRICS = [
    "impressions", "clicks", "ctr", "spend", "cpc", "cpm",
    "conversion", "conversion_rate", "cost_per_conversion",
    "video_play_actions", "video_watched_2s", "video_watched_6s",
    "video_views_p25", "video_views_p50", "video_views_p75", "video_views_p100",
    "follows", "likes", "comments", "shares",
    "reach", "frequency"
]

DIMENSIONS = ["stat_time_day", "ad_id"]


class C:
    RESET = "\033[0m"
    BOLD = "\033[1m"
    RED = "\033[91m"
    GREEN = "\033[92m"
    YELLOW = "\033[93m"
    CYAN = "\033[96m"
    GRAY = "\033[90m"


def escape(value) -> str:
    if value is None:
        return "\\N"
    if isinstance(value, (dict, list)):
        return json.dumps(value, ensure_ascii=False).replace("\\", "\\\\").replace("\t", "\\t").replace("\n", "\\n")
    return str(value).replace("\\", "\\\\").replace("\t", "\\t").replace("\n", "\\n")


def save_to_db(rows: list):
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
            cur.execute("CREATE TEMP TABLE tmp (LIKE ad_performance.tiktok_daily_perform INCLUDING ALL) ON COMMIT DROP")
            cur.copy_from(buffer, "tmp", columns=cols)
            cur.execute(f"""
                INSERT INTO ad_performance.tiktok_daily_perform ({','.join(cols)})
                SELECT {','.join(cols)} FROM tmp
                ON CONFLICT (account_id, ad_id, date) DO UPDATE SET
                    {','.join(f'{c}=EXCLUDED.{c}' for c in cols if c not in ('account_id','ad_id','date'))}
            """)
        conn.commit()
        return len(rows)
    finally:
        conn.close()


def fetch_all_ads(advertiser_id: str, access_token: str, max_retries: int = 3) -> dict:
    ad_map = {}
    page = 1

    while True:
        retry_count = 0

        while retry_count <= max_retries:
            response = requests.get(
                f"{BASE_URL}/ad/get/",
                headers={"Access-Token": access_token},
                params={"advertiser_id": advertiser_id, "page": page, "page_size": 1000},
                timeout=60
            )
            response.raise_for_status()
            result = response.json()

            if result.get("code") == 40100:
                retry_count += 1
                time.sleep(retry_count * 3)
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

    return ad_map


def fetch_reports(advertiser_id: str, access_token: str, start_date: str, end_date: str) -> list:
    all_reports = []
    page = 1
    max_retries = 3

    while True:
        retry_count = 0

        while retry_count <= max_retries:
            response = requests.get(
                f"{BASE_URL}/report/integrated/get/",
                headers={"Access-Token": access_token},
                params={
                    "advertiser_id": advertiser_id,
                    "report_type": "BASIC",
                    "data_level": "AUCTION_AD",
                    "dimensions": json.dumps(DIMENSIONS),
                    "metrics": json.dumps(METRICS),
                    "start_date": start_date,
                    "end_date": end_date,
                    "page": page,
                    "page_size": 1000
                },
                timeout=60
            )
            response.raise_for_status()
            result = response.json()

            if result.get("code") == 40100:
                retry_count += 1
                time.sleep(retry_count * 3)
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
            time.sleep(0.3)
            break

    return all_reports


def fetch_period(account: dict, frdate: str, todate: str) -> dict:
    account_id = account["account_id"]
    account_name = account["account_name"]
    access_token = account["access_token"]

    try:
        ad_map = fetch_all_ads(account_id, access_token)
        reports = fetch_reports(account_id, access_token, frdate, todate)

        rows = []
        for r in reports:
            dims = r.get("dimensions", {})
            metrics = r.get("metrics", {})
            ad_id = dims.get("ad_id")
            ad_info = ad_map.get(ad_id, {})

            stat_time = dims.get("stat_time_day", "")
            date = stat_time.split(" ")[0] if stat_time else ""

            rows.append({
                "account_id": account_id,
                "account_name": account_name,
                "ad_id": ad_id,
                "ad_code": ad_info.get("ad_code", ""),
                "date": date,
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

        saved = save_to_db(rows) if rows else 0
        return {"success": True, "count": len(rows), "saved": saved}

    except Exception as e:
        return {"success": False, "error": str(e), "count": 0}


def process_account(account: dict, end_date: str) -> dict:
    account_id = account["account_id"]
    current_end = datetime.strptime(end_date, "%Y-%m-%d")
    consecutive_empty = 0
    total_records = 0

    print(f"  {C.CYAN}[{account_id}]{C.RESET} 시작")

    while consecutive_empty < 3:
        frdate = (current_end - timedelta(days=BATCH_DAYS - 1)).strftime("%Y-%m-%d")
        todate = current_end.strftime("%Y-%m-%d")

        print(f"    {C.GRAY}[{account_id}] {frdate} ~ {todate} 조회중...{C.RESET}")

        result = fetch_period(account, frdate, todate)

        if not result["success"]:
            print(f"    {C.RED}[{account_id}] 에러: {result['error']}{C.RESET}")
            break

        count = result["count"]
        total_records += count

        if count == 0:
            consecutive_empty += 1
            print(f"    {C.YELLOW}[{account_id}] {frdate} ~ {todate}: 데이터 없음 (연속 {consecutive_empty}회){C.RESET}")
        else:
            consecutive_empty = 0
            print(f"    {C.GREEN}[{account_id}] {frdate} ~ {todate}: {count}건 저장{C.RESET}")

        current_end -= timedelta(days=BATCH_DAYS)

    return {"account_id": account_id, "total_records": total_records}


def main(end_date: str, workers: int, account_ids: list[str] = None):
    start_time = datetime.now()
    if account_ids:
        accounts = []
        for aid in account_ids:
            account = get_account_by_id(aid)
            if not account:
                print(f"{C.RED}계정을 찾을 수 없습니다: {aid}{C.RESET}")
                continue
            accounts.append(account)
        if not accounts:
            print(f"{C.RED}유효한 계정이 없습니다{C.RESET}")
            return
    else:
        accounts = get_all_accounts()

    print(f"{C.BOLD}=== TikTok Daily Backfill ==={C.RESET}")
    print(f"계정: {C.CYAN}{len(accounts)}개{C.RESET} | 종료일: {C.YELLOW}{end_date}{C.RESET} | 스레드: {C.YELLOW}{workers}{C.RESET}")
    print("-" * 60)

    results = []
    with ThreadPoolExecutor(max_workers=workers) as ex:
        futures = {ex.submit(process_account, acc, end_date): acc for acc in accounts}
        for future in as_completed(futures):
            result = future.result()
            results.append(result)
            print(f"{C.GREEN}[완료]{C.RESET} {C.CYAN}{result['account_id']}{C.RESET}: {C.BOLD}{result['total_records']:,}건{C.RESET}")

    total = sum(r["total_records"] for r in results)
    elapsed = (datetime.now() - start_time).total_seconds()

    print("-" * 60)
    print(f"계정: {C.CYAN}{len(accounts)}개{C.RESET}")
    print(f"총 레코드: {C.GREEN}{total:,}건{C.RESET}")
    print(f"소요 시간: {C.YELLOW}{elapsed:.1f}초{C.RESET}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="TikTok Daily 전체 히스토리 수집")
    parser.add_argument("--end-date", required=True, help="종료일 (YYYY-MM-DD)")
    parser.add_argument("--workers", type=int, default=3, help="동시 계정 처리 수 (QPS 제한으로 3 권장)")
    parser.add_argument("--account-id", nargs="+", default=None, help="계정 ID (여러 개 가능, 없으면 전체)")
    args = parser.parse_args()

    main(args.end_date, args.workers, args.account_id)
