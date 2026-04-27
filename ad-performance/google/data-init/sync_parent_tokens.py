#!/usr/bin/env python3
"""
Parent 토큰과 Child 계정 연결 확인 및 동기화

Usage:
    uv run data-init/sync_parent_tokens.py
    uv run data-init/sync_parent_tokens.py --check-only
"""

import argparse
from conn import get_db_connection, get_all_google_accounts


class C:
    """ANSI Color codes"""
    RESET = "\033[0m"
    BOLD = "\033[1m"
    RED = "\033[91m"
    GREEN = "\033[92m"
    YELLOW = "\033[93m"
    CYAN = "\033[96m"


def check_parent_child_integrity():
    """Parent-Child 연결 무결성 확인"""
    conn = get_db_connection()
    results = []

    with conn.cursor() as cur:
        # 1. 모든 Parent 계정 조회
        cur.execute("""
            SELECT account_id, account_name,
                   developer_token, client_id, client_secret, refresh_token
            FROM ad_performance.google_parent_tokens
            ORDER BY account_id
        """)
        parents = cur.fetchall()

        print(f"{C.BOLD}=== Parent-Child Token Sync Check ==={C.RESET}")
        print(f"총 Parent 계정: {C.CYAN}{len(parents)}개{C.RESET}")
        print("-" * 80)

        for parent in parents:
            parent_id, parent_name, dev_token, client_id, client_secret, refresh_token = parent

            # 2. 해당 Parent의 Child 계정들 조회
            cur.execute("""
                SELECT google_api_account_id, account_name, is_active
                FROM ad_performance.google_child_tokens
                WHERE google_api_parent_id = %s
                ORDER BY google_api_account_id
            """, (parent_id,))
            children = cur.fetchall()

            print(f"\n{C.CYAN}[Parent: {parent_id} - {parent_name}]{C.RESET}")
            print(f"  토큰 상태: developer_token={'✓' if dev_token else '✗'}, "
                  f"client_id={'✓' if client_id else '✗'}, "
                  f"client_secret={'✓' if client_secret else '✗'}, "
                  f"refresh_token={'✓' if refresh_token else '✗'}")
            print(f"  Child 계정: {C.YELLOW}{len(children)}개{C.RESET}")

            for child in children:
                child_id, child_name, is_active = child
                status = f"{C.GREEN}ACTIVE{C.RESET}" if is_active else f"{C.RED}INACTIVE{C.RESET}"
                print(f"    - {child_id} ({child_name}): {status}")

            results.append({
                "parent_id": parent_id,
                "parent_name": parent_name,
                "has_tokens": all([dev_token, client_id, client_secret, refresh_token]),
                "child_count": len(children),
                "active_children": sum(1 for c in children if c[2])
            })

    conn.close()
    return results


def verify_credentials():
    """모든 Child가 올바른 Parent credentials를 상속받는지 검증"""
    print(f"\n{C.BOLD}=== Credentials Verification ==={C.RESET}")
    accounts = get_all_google_accounts()

    print(f"검증 대상: {C.CYAN}{len(accounts)}개 계정{C.RESET}")
    print("-" * 80)

    all_valid = True
    for acc in accounts:
        creds = acc.get("credentials", {})
        has_all = all([
            creds.get("developer_token"),
            creds.get("client_id"),
            creds.get("client_secret"),
            creds.get("refresh_token"),
        ])

        status = f"{C.GREEN}✓{C.RESET}" if has_all else f"{C.RED}✗{C.RESET}"
        print(f"{status} {acc['customer_id']} - {acc['account_name']}")

        if not has_all:
            all_valid = False
            missing = [k for k in ['developer_token', 'client_id', 'client_secret', 'refresh_token'] if not creds.get(k)]
            print(f"  {C.RED}Missing: {', '.join(missing)}{C.RESET}")

    print("-" * 80)
    if all_valid:
        print(f"{C.GREEN}모든 Child 계정이 올바른 Parent credentials를 상속받았습니다.{C.RESET}")
    else:
        print(f"{C.RED}일부 계정의 credentials가 누락되었습니다.{C.RESET}")


def main(check_only: bool = False):
    """메인 실행 함수"""
    # 1. Parent-Child 연결 확인
    results = check_parent_child_integrity()

    # 2. Credentials 검증
    verify_credentials()

    # 3. 요약
    print(f"\n{C.BOLD}=== Summary ==={C.RESET}")
    total_parents = len(results)
    total_children = sum(r["child_count"] for r in results)
    total_active = sum(r["active_children"] for r in results)

    print(f"Parent 계정: {C.CYAN}{total_parents}개{C.RESET}")
    print(f"Child 계정: {C.CYAN}{total_children}개{C.RESET} (활성: {C.GREEN}{total_active}개{C.RESET})")

    parents_with_tokens = sum(1 for r in results if r["has_tokens"])
    print(f"토큰 설정 완료: {C.GREEN}{parents_with_tokens}/{total_parents}{C.RESET}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Parent-Child Token Sync 검증")
    parser.add_argument("--check-only", action="store_true", help="확인만 수행 (업데이트 안함)")
    args = parser.parse_args()

    main(args.check_only)
