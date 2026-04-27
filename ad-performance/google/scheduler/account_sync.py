import argparse
import logging
import os
import sys
import time
from datetime import datetime
from logging.handlers import RotatingFileHandler

from dotenv import load_dotenv
from google.ads.googleads.client import GoogleAdsClient
from google.ads.googleads.errors import GoogleAdsException

from conn import get_db_connection


class C:
    RESET = "\033[0m"
    BOLD = "\033[1m"
    RED = "\033[91m"
    GREEN = "\033[92m"
    YELLOW = "\033[93m"
    CYAN = "\033[96m"
    GRAY = "\033[90m"


def setup_logging():
    log_dir = os.path.join(os.path.dirname(__file__), "..", "logs")
    os.makedirs(log_dir, exist_ok=True)
    log_file = os.path.join(log_dir, "account_sync_google.log")

    formatter = logging.Formatter("%(asctime)s [%(levelname)s] %(message)s")

    file_handler = RotatingFileHandler(log_file, maxBytes=10 * 1024 * 1024, backupCount=30)
    file_handler.setFormatter(formatter)

    console_handler = logging.StreamHandler()
    console_handler.setFormatter(formatter)

    logger = logging.getLogger("account_sync_google")
    logger.setLevel(logging.INFO)
    logger.addHandler(file_handler)
    logger.addHandler(console_handler)

    return logger


logger = setup_logging()


def get_parent_tokens(parent_filter: str = None) -> list[dict]:
    conn = get_db_connection()
    cursor = conn.cursor()

    query = """
        SELECT account_id, account_name, developer_token, client_id, client_secret, refresh_token
        FROM ad_performance.google_parent_tokens
        WHERE refresh_token != ''
    """
    params = []

    if parent_filter:
        query += " AND account_id = %s"
        params.append(parent_filter)

    query += " ORDER BY account_id"

    cursor.execute(query, params)
    rows = cursor.fetchall()
    cursor.close()
    conn.close()

    return [
        {
            "account_id": row[0],
            "account_name": row[1],
            "developer_token": row[2],
            "client_id": row[3],
            "client_secret": row[4],
            "refresh_token": row[5],
        }
        for row in rows
    ]


def fetch_children(client, parent_id: str) -> list[dict]:
    ga_service = client.get_service("GoogleAdsService")

    query = """
        SELECT
            customer_client.client_customer,
            customer_client.descriptive_name,
            customer_client.manager,
            customer_client.id,
            customer_client.status
        FROM customer_client
        WHERE customer_client.level = 1
    """

    response = ga_service.search(customer_id=parent_id, query=query)

    children = []
    for row in response:
        cc = row.customer_client
        if cc.manager:
            continue
        children.append({
            "account_id": str(cc.id),
            "account_name": cc.descriptive_name,
            "status": cc.status.name,
        })

    return children


def get_existing_active_children(parent_id: str) -> set[str]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT google_api_account_id
        FROM ad_performance.google_child_tokens
        WHERE google_api_parent_id = %s AND is_active = true
    """, (parent_id,))
    result = {row[0] for row in cursor.fetchall()}
    cursor.close()
    conn.close()
    return result


def upsert_children(children: list[dict], parent_id: str) -> int:
    conn = get_db_connection()
    cursor = conn.cursor()

    for child in children:
        cursor.execute("""
            INSERT INTO ad_performance.google_child_tokens
                (google_api_account_id, account_name, google_api_parent_id, is_active)
            VALUES (%s, %s, %s, true)
            ON CONFLICT (google_api_account_id) DO UPDATE SET
                account_name = EXCLUDED.account_name,
                google_api_parent_id = EXCLUDED.google_api_parent_id,
                is_active = true
        """, (child["account_id"], child["account_name"], parent_id))

    count = cursor.rowcount
    conn.commit()
    cursor.close()
    conn.close()
    return count


def deactivate_missing_children(parent_id: str, found_ids: list[str]) -> int:
    if not found_ids:
        return 0

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        UPDATE ad_performance.google_child_tokens
        SET is_active = false
        WHERE google_api_parent_id = %s
        AND google_api_account_id NOT IN %s
        AND is_active = true
    """, (parent_id, tuple(found_ids)))

    count = cursor.rowcount
    conn.commit()
    cursor.close()
    conn.close()
    return count


def sync_parent(parent: dict, dry_run: bool = False) -> dict:
    parent_id = parent["account_id"]
    parent_name = parent["account_name"]

    credentials = {
        "developer_token": parent["developer_token"],
        "client_id": parent["client_id"],
        "client_secret": parent["client_secret"],
        "refresh_token": parent["refresh_token"],
        "use_proto_plus": True,
        "login_customer_id": parent_id,
    }
    client = GoogleAdsClient.load_from_dict(credentials)

    all_children = fetch_children(client, parent_id)
    active_children = [c for c in all_children if c["status"] == "ENABLED"]
    disabled_children = [c for c in all_children if c["status"] != "ENABLED"]

    active_ids = [c["account_id"] for c in active_children]

    existing_ids = get_existing_active_children(parent_id)
    new_count = sum(1 for cid in active_ids if cid not in existing_ids)

    deactivated = 0
    if not dry_run:
        upsert_children(active_children, parent_id)
        deactivated = deactivate_missing_children(parent_id, active_ids)
    else:
        if active_ids:
            would_deactivate = existing_ids - set(active_ids)
            deactivated = len(would_deactivate)

    for dc in disabled_children:
        logger.info(f"  [{parent_id}] Disabled child: {dc['account_id']} - {dc['account_name']} ({dc['status']})")

    return {
        "success": True,
        "parent_id": parent_id,
        "parent_name": parent_name,
        "active_count": len(active_children),
        "disabled_count": len(disabled_children),
        "active_children": active_children,
        "disabled_children": disabled_children,
        "new_count": new_count,
        "deactivated": deactivated,
    }


def main(parent_filter: str = None, dry_run: bool = False):
    start_time = datetime.now()

    mode = f" {C.YELLOW}(DRY RUN){C.RESET}" if dry_run else ""
    print(f"\n{C.BOLD}[{start_time}] Google Ads Account Sync Starting{C.RESET}{mode}")
    logger.info(f"Account sync started{' (dry-run)' if dry_run else ''}")

    load_dotenv()
    parents = get_parent_tokens(parent_filter)
    print(f"Parents: {C.CYAN}{len(parents)}{C.RESET}\n")

    if not parents:
        print(f"  {C.YELLOW}No parents found{C.RESET}")
        return

    results = []
    for parent in parents:
        parent_id = parent["account_id"]
        parent_name = parent["account_name"]

        try:
            result = sync_parent(parent, dry_run)
            results.append(result)
            print(
                f"  {C.GREEN}[OK]{C.RESET} {C.CYAN}{parent_id} - {parent_name}{C.RESET}: "
                f"{result['active_count']} active, {result['disabled_count']} disabled "
                f"({result['new_count']} new, {result['deactivated']} deactivated)"
            )
            for ac in result.get("active_children", []):
                print(f"    {C.GREEN}[ACTIVE]   {ac['account_id']} - {ac['account_name']}{C.RESET}")
            for dc in result.get("disabled_children", []):
                print(f"    {C.GRAY}[DISABLED] {dc['account_id']} - {dc['account_name']} ({dc['status']}){C.RESET}")
            logger.info(
                f"[{parent_id}] Success: {result['active_count']} active, {result['disabled_count']} disabled, "
                f"{result['new_count']} new, {result['deactivated']} deactivated"
            )
        except GoogleAdsException as e:
            error_msg = f"API Error: {e.failure.errors[0].message if e.failure.errors else str(e)}"
            results.append({"success": False, "parent_id": parent_id, "parent_name": parent_name, "error": error_msg})
            print(f"  {C.RED}[FAIL]{C.RESET} {C.CYAN}{parent_id} - {parent_name}{C.RESET}: {error_msg}")
            logger.error(f"[{parent_id}] Failed: {error_msg}")
        except Exception as e:
            results.append({"success": False, "parent_id": parent_id, "parent_name": parent_name, "error": str(e)})
            print(f"  {C.RED}[FAIL]{C.RESET} {C.CYAN}{parent_id} - {parent_name}{C.RESET}: {e}")
            logger.error(f"[{parent_id}] Failed: {e}")

        time.sleep(0.5)

    success_count = sum(1 for r in results if r["success"])
    failed_count = sum(1 for r in results if not r["success"])
    total_active = sum(r.get("active_count", 0) for r in results if r["success"])
    total_disabled = sum(r.get("disabled_count", 0) for r in results if r["success"])
    total_new = sum(r.get("new_count", 0) for r in results if r["success"])
    total_deactivated = sum(r.get("deactivated", 0) for r in results if r["success"])
    elapsed = (datetime.now() - start_time).total_seconds()

    print(f"\n{C.BOLD}=== COMPLETE ==={C.RESET}")
    print(f"Parents: {C.GREEN}{success_count}{C.RESET} / Failed: {C.RED}{failed_count}{C.RESET}")
    print(f"Total children: {C.GREEN}{total_active}{C.RESET} active, {C.GRAY}{total_disabled}{C.RESET} disabled ({total_new} new, {total_deactivated} deactivated)")
    print(f"Elapsed: {C.YELLOW}{elapsed:.1f}s{C.RESET}\n")

    logger.info(
        f"Account sync complete. Parents: {success_count}, Failed: {failed_count}, "
        f"Active: {total_active}, Disabled: {total_disabled}, New: {total_new}, Deactivated: {total_deactivated}"
    )

    if failed_count > 0:
        sys.exit(1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Google Ads Account Sync (Parent -> Child)")
    parser.add_argument("--parent", help="Sync specific parent account ID only")
    parser.add_argument("--dry-run", action="store_true", help="Preview changes without modifying DB")
    args = parser.parse_args()
    main(parent_filter=args.parent, dry_run=args.dry_run)
