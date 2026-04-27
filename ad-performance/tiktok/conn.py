"""DB Connection"""

import os
import psycopg2
from psycopg2.extras import RealDictCursor
from dotenv import load_dotenv

load_dotenv()


def get_connection():
    conn = psycopg2.connect(
        host=os.getenv("DB_HOST"),
        port=int(os.getenv("DB_PORT", "5432")),
        database=os.getenv("DB_NAME"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        options="-c search_path=ad_performance,public"
    )
    conn.cursor_factory = RealDictCursor
    return conn


def get_all_accounts():
    """
    tiktok_child_tokens 테이블에서 모든 계정 조회

    Returns:
        list: [{"account_id": "...", "account_name": "...", "access_token": "..."}, ...]
    """
    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT tiktok_api_account_id, account_name, access_token
                FROM ad_performance.tiktok_child_tokens
                ORDER BY tiktok_api_account_id
            """)
            return [
                {
                    "account_id": row["tiktok_api_account_id"],
                    "account_name": row["account_name"],
                    "access_token": row["access_token"]
                }
                for row in cursor.fetchall()
            ]
    finally:
        conn.close()


def get_account(account_id: str):
    """
    특정 계정 조회

    Returns:
        dict: {"account_id": "...", "account_name": "...", "access_token": "..."} or None
    """
    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT tiktok_api_account_id, account_name, access_token
                FROM ad_performance.tiktok_child_tokens
                WHERE tiktok_api_account_id = %s
            """, (account_id,))
            row = cursor.fetchone()
            if row:
                return {
                    "account_id": row["tiktok_api_account_id"],
                    "account_name": row["account_name"],
                    "access_token": row["access_token"]
                }
            return None
    finally:
        conn.close()
