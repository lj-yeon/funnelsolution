import argparse
import json
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta
from io import StringIO
import requests

from conn import get_db_connection, get_all_child_accounts

API_URL = "https://graph.facebook.com/v21.0"
BATCH_DAYS = 5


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
            cur.execute("CREATE TEMP TABLE tmp (LIKE ad_performance.meta_daily_perform INCLUDING DEFAULTS) ON COMMIT DROP")
            cur.copy_from(buffer, "tmp", columns=cols)
            cur.execute(f"""
                INSERT INTO ad_performance.meta_daily_perform ({','.join(cols)})
                SELECT DISTINCT ON (account_id, ad_id, date) {','.join(cols)} FROM tmp
                ON CONFLICT (account_id, ad_id, date) DO UPDATE SET
                    {','.join(f'{c}=EXCLUDED.{c}' for c in cols if c not in ('account_id','ad_id','date'))}
            """)
        conn.commit()
        return len(rows)
    finally:
        conn.close()


def fetch_period(account: dict, frdate: str, todate: str) -> dict:
    account_id = account["account_id"]
    token = account["token"]

    try:
        params = {
            "access_token": token,
            "level": "ad",
            "time_range": json.dumps({"since": frdate, "until": todate}),
            "time_increment": 1,
            "fields": "ad_id,ad_name,campaign_id,campaign_name,adset_id,adset_name,date_start,impressions,clicks,spend,ctr,cpc,cpm,reach,frequency,actions,conversions,cost_per_action_type,action_values",
            "limit": 500,
        }

        all_data = []
        url = f"{API_URL}/{account_id}/insights"
        while url:
            result = requests.get(url, params=params).json()
            if "error" in result:
                return {"success": False, "error": result['error'].get('message'), "count": 0}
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

        saved = save_to_db(rows) if rows else 0
        return {"success": True, "count": len(all_data), "saved": saved}

    except Exception as e:
        return {"success": False, "error": str(e), "count": 0}


def process_account(account: dict, start_date: str) -> dict:
    account_id = account["account_id"]
    current = datetime.strptime(start_date, "%Y-%m-%d")
    end_date = datetime.now().date()

    total_records = 0

    print(f"  {C.CYAN}[{account_id}]{C.RESET} 시작")

    while current.date() <= end_date:
        batch_end = current + timedelta(days=BATCH_DAYS - 1)
        if batch_end.date() > end_date:
            batch_end = datetime.combine(end_date, datetime.min.time())

        frdate = current.strftime("%Y-%m-%d")
        todate = batch_end.strftime("%Y-%m-%d")

        print(f"    {C.GRAY}[{account_id}] {frdate} ~ {todate} 조회중...{C.RESET}")

        result = fetch_period(account, frdate, todate)

        if not result["success"]:
            print(f"    {C.RED}[{account_id}] 에러: {result['error']}{C.RESET}")
            break

        count = result["count"]
        total_records += count

        if count == 0:
            print(f"    {C.YELLOW}[{account_id}] {frdate} ~ {todate}: 데이터 없음{C.RESET}")
        else:
            print(f"    {C.GREEN}[{account_id}] {frdate} ~ {todate}: {count}건 저장{C.RESET}")

        current = batch_end + timedelta(days=1)

    return {"account_id": account_id, "total_records": total_records}


def main(start_date: str, workers: int):
    start_time = datetime.now()
    accounts = get_all_child_accounts()

    end_date = datetime.now().date()

    print(f"{C.BOLD}=== Meta Daily Sync (Forward) ==={C.RESET}")
    print(f"시작점: {C.YELLOW}{start_date}{C.RESET} → 종료: {C.YELLOW}{end_date}{C.RESET}")
    print(f"계정: {C.CYAN}{len(accounts)}개{C.RESET} | 스레드: {C.YELLOW}{workers}{C.RESET}")
    print("-" * 60)

    results = []
    with ThreadPoolExecutor(max_workers=workers) as ex:
        futures = {ex.submit(process_account, acc, start_date): acc for acc in accounts}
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
    parser = argparse.ArgumentParser(description="Meta Daily 시작점부터 현재까지 조회")
    parser.add_argument("--start-date", required=True, help="시작일 (YYYY-MM-DD)")
    parser.add_argument("--workers", type=int, default=5, help="동시 계정 처리 수")
    args = parser.parse_args()

    main(args.start_date, args.workers)
