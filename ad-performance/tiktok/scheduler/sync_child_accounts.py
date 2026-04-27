import argparse
import logging
import os
import sys
import time
from datetime import datetime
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


def setup_logging():
    log_dir = os.path.join(os.path.dirname(__file__), "..", "logs")
    os.makedirs(log_dir, exist_ok=True)
    log_file = os.path.join(log_dir, "sync_child.log")

    formatter = logging.Formatter("%(asctime)s [%(levelname)s] %(message)s")

    file_handler = RotatingFileHandler(log_file, maxBytes=10 * 1024 * 1024, backupCount=30)
    file_handler.setFormatter(formatter)

    console_handler = logging.StreamHandler()
    console_handler.setFormatter(formatter)

    logger = logging.getLogger("sync_child")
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


def get_parent_accounts() -> list[dict]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT account_id, account_name, token
        FROM ad_performance.tiktok_parent_tokens
        WHERE token IS NOT NULL
        ORDER BY account_id
    """)
    rows = cursor.fetchall()
    cursor.close()
    conn.close()
    return [{"account_id": row[0], "account_name": row[1], "token": row[2]} for row in rows]


def get_existing_children(parent_id: str) -> dict:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT tiktok_api_account_id, account_name
        FROM ad_performance.tiktok_child_tokens
        WHERE tiktok_api_parent_id = %s
    """, (parent_id,))
    rows = cursor.fetchall()
    cursor.close()
    conn.close()
    return {row[0]: row[1] for row in rows}


def fetch_bc_advertisers(bc_id: str, access_token: str) -> list[dict]:
    all_advertisers = []
    page = 1

    while True:
        for attempt in range(MAX_RETRIES):
            try:
                response = requests.get(
                    f"{BASE_URL}/bc/asset/get/",
                    headers={"Access-Token": access_token},
                    params={
                        "bc_id": bc_id,
                        "asset_type": "ADVERTISER",
                        "page": page,
                        "page_size": 50,
                    },
                    timeout=60,
                )
                response.raise_for_status()
                result = response.json()

                if result.get("code") == 40100:
                    time.sleep(RETRY_DELAYS[attempt] if attempt < len(RETRY_DELAYS) else 30)
                    continue

                if result.get("code") != 0:
                    raise Exception(f"BC Asset API Error [{result.get('code')}]: {result.get('message')}")

                data = result.get("data", {})
                assets = data.get("list", [])

                if not assets:
                    return all_advertisers

                for asset in assets:
                    all_advertisers.append({
                        "advertiser_id": str(asset.get("asset_id", "")),
                        "advertiser_name": asset.get("asset_name", ""),
                    })

                page_info = data.get("page_info", {})
                if page >= page_info.get("total_page", 1):
                    return all_advertisers

                page += 1
                time.sleep(0.5)
                break

            except requests.exceptions.RequestException as e:
                if attempt < MAX_RETRIES - 1:
                    time.sleep(RETRY_DELAYS[attempt])
                else:
                    raise e

    return all_advertisers


def sync_parent(parent: dict, dry_run: bool) -> dict:
    bc_id = parent["account_id"]
    bc_name = parent["account_name"]
    access_token = parent["token"]

    try:
        api_advertisers = fetch_bc_advertisers(bc_id, access_token)
        existing_children = get_existing_children(bc_id)

        inserted = 0
        updated = 0
        unchanged = 0

        for adv in api_advertisers:
            adv_id = adv["advertiser_id"]
            adv_name = adv["advertiser_name"]

            if adv_id not in existing_children:
                if dry_run:
                    print(f"    {C.GREEN}[DRY-RUN INSERT]{C.RESET} {adv_id} ({adv_name})")
                else:
                    conn = get_db_connection()
                    cursor = conn.cursor()
                    cursor.execute("""
                        INSERT INTO ad_performance.tiktok_child_tokens
                            (tiktok_api_account_id, account_name, access_token, tiktok_api_parent_id, updated_at)
                        VALUES (%s, %s, %s, %s, now())
                    """, (adv_id, adv_name, access_token, bc_id))
                    conn.commit()
                    cursor.close()
                    conn.close()
                inserted += 1
            elif existing_children[adv_id] != adv_name:
                if dry_run:
                    print(f"    {C.YELLOW}[DRY-RUN UPDATE]{C.RESET} {adv_id}: {existing_children[adv_id]} -> {adv_name}")
                else:
                    conn = get_db_connection()
                    cursor = conn.cursor()
                    cursor.execute("""
                        UPDATE ad_performance.tiktok_child_tokens
                        SET account_name = %s, updated_at = now()
                        WHERE tiktok_api_account_id = %s AND tiktok_api_parent_id = %s
                    """, (adv_name, adv_id, bc_id))
                    conn.commit()
                    cursor.close()
                    conn.close()
                updated += 1
            else:
                unchanged += 1

        return {
            "success": True,
            "bc_id": bc_id,
            "bc_name": bc_name,
            "api_count": len(api_advertisers),
            "inserted": inserted,
            "updated": updated,
            "unchanged": unchanged,
        }

    except Exception as e:
        logger.error(f"[{bc_id}] Error: {e}")
        return {"success": False, "bc_id": bc_id, "bc_name": bc_name, "error": str(e)}


def main(dry_run: bool = False):
    start_time = datetime.now()
    mode = "DRY-RUN" if dry_run else "LIVE"

    print(f"\n{C.BOLD}[{start_time}] TikTok Child Account Sync Starting ({mode}){C.RESET}")
    logger.info(f"Child account sync started (mode: {mode})")

    parents = get_parent_accounts()
    print(f"Parent accounts (BC): {C.CYAN}{len(parents)}{C.RESET}\n")

    results = []
    for parent in parents:
        print(f"  {C.BOLD}BC: {parent['account_id']} ({parent['account_name']}){C.RESET}")
        result = sync_parent(parent, dry_run)
        results.append(result)

        if result["success"]:
            print(f"    {C.GREEN}[OK]{C.RESET} API: {result['api_count']} | "
                  f"Insert: {C.GREEN}{result['inserted']}{C.RESET} | "
                  f"Update: {C.YELLOW}{result['updated']}{C.RESET} | "
                  f"Unchanged: {C.GRAY}{result['unchanged']}{C.RESET}")
            logger.info(f"[{result['bc_id']}] Success: API={result['api_count']}, "
                        f"Insert={result['inserted']}, Update={result['updated']}, Unchanged={result['unchanged']}")
        else:
            print(f"    {C.RED}[FAIL]{C.RESET} {result['error']}")
            logger.error(f"[{result['bc_id']}] Failed: {result['error']}")

    success_count = sum(1 for r in results if r["success"])
    failed_count = sum(1 for r in results if not r["success"])
    total_inserted = sum(r.get("inserted", 0) for r in results if r["success"])
    total_updated = sum(r.get("updated", 0) for r in results if r["success"])
    total_unchanged = sum(r.get("unchanged", 0) for r in results if r["success"])
    elapsed = (datetime.now() - start_time).total_seconds()

    print(f"\n{C.BOLD}=== COMPLETE ({mode}) ==={C.RESET}")
    print(f"Parents: {C.GREEN}{success_count}{C.RESET} OK / {C.RED}{failed_count}{C.RESET} FAIL")
    print(f"Inserted: {C.GREEN}{total_inserted}{C.RESET} | Updated: {C.YELLOW}{total_updated}{C.RESET} | Unchanged: {C.GRAY}{total_unchanged}{C.RESET}")
    print(f"Elapsed: {C.YELLOW}{elapsed:.1f}s{C.RESET}\n")

    logger.info(f"Child account sync complete ({mode}). Parents: {success_count} OK / {failed_count} FAIL, "
                f"Insert={total_inserted}, Update={total_updated}, Unchanged={total_unchanged}")

    if failed_count > 0:
        sys.exit(1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Sync TikTok BC child advertiser accounts")
    parser.add_argument("--dry-run", action="store_true", help="Preview changes without writing to DB")
    args = parser.parse_args()
    main(dry_run=args.dry_run)
