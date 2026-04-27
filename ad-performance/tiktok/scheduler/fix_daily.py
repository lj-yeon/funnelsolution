#!/usr/bin/env python3
"""
TikTok daily_perform 테이블의 ad_code 필드를 단일 SQL UPDATE로 빠르게 마이그레이션.

기존 migrate_tiktok_ad_code.py와 동일한 로직이지만,
Python 루프 대신 PostgreSQL regexp_match를 사용하여 한 번에 처리합니다.

Usage:
    uv run migrate_tiktok_ad_code_fast.py --dry-run   # 미리보기 (업데이트 안함)
    uv run migrate_tiktok_ad_code_fast.py             # 실제 업데이트 실행
"""

import argparse
import json
import os
import sys
from datetime import datetime

import psycopg2
from dotenv import load_dotenv


TABLE_NAME = "ad_performance.tiktok_daily_perform"
SOURCE_COLUMN = "adgroup_name"

COUNT_SQL = f"""
SELECT COUNT(*) FROM {TABLE_NAME}
WHERE (ad_code NOT LIKE '%ue_%' AND {SOURCE_COLUMN} LIKE '%ue_%')
   OR (ad_code ~ '^ue_[0-9]' AND {SOURCE_COLUMN} ~ '^ue_[A-Za-z]')
   OR (ad_code !~ '^ue_' AND ad_code LIKE '%ue_%' AND {SOURCE_COLUMN} ~ '^ue_[A-Za-z]')
"""

UPDATE_SQL = """
UPDATE ad_performance.tiktok_daily_perform
SET
    adgroup_name = ad_code,
    ad_code = (regexp_match(adgroup_name, '(ue_[^\\s(]+)'))[1]
WHERE (ad_code NOT LIKE '%ue_%' AND adgroup_name LIKE '%ue_%')
   OR (ad_code ~ '^ue_[0-9]' AND adgroup_name ~ '^ue_[A-Za-z]')
   OR (ad_code !~ '^ue_' AND ad_code LIKE '%ue_%' AND adgroup_name ~ '^ue_[A-Za-z]')
"""


def get_db_connection():
    load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".env"))
    return psycopg2.connect(
        host=os.environ["DB_HOST"],
        port=os.environ["DB_PORT"],
        dbname=os.environ["DB_NAME"],
        user=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"],
    )


def main(dry_run: bool = False):
    start_time = datetime.now()

    # [1/4] DB 연결
    print("[1/4] Connecting to DB...", file=sys.stderr)
    conn = get_db_connection()
    cursor = conn.cursor()

    # [2/4] 업데이트 대상 수 확인
    print("[2/4] Counting records to update...", file=sys.stderr)
    cursor.execute(COUNT_SQL)
    records_to_update = cursor.fetchone()[0]

    if dry_run:
        elapsed = (datetime.now() - start_time).total_seconds()
        result = {
            "table": TABLE_NAME,
            "dry_run": True,
            "records_to_update": records_to_update,
        }
        print(json.dumps(result, indent=2))
        cursor.close()
        conn.close()
        return

    # [3/4] 실제 UPDATE 실행
    print(f"[3/4] Executing UPDATE...", file=sys.stderr)
    try:
        cursor.execute(UPDATE_SQL)
        updated_rows = cursor.rowcount
    except Exception as e:
        conn.rollback()
        print(f"Error during update: {e}", file=sys.stderr)
        cursor.close()
        conn.close()
        sys.exit(1)

    # [4/4] 커밋
    print("[4/4] Committing...", file=sys.stderr)
    conn.commit()

    elapsed = (datetime.now() - start_time).total_seconds()

    result = {
        "table": TABLE_NAME,
        "records_to_update": records_to_update,
        "updated_rows": updated_rows,
        "elapsed_seconds": round(elapsed, 1),
    }
    print(json.dumps(result, indent=2))

    cursor.close()
    conn.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="TikTok daily_perform 테이블의 ad_code를 단일 SQL UPDATE로 빠르게 마이그레이션"
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="실제 업데이트 없이 업데이트 대상 수만 조회"
    )
    args = parser.parse_args()
    main(dry_run=args.dry_run)
