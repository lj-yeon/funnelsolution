import os
import psycopg2
from dotenv import load_dotenv

load_dotenv()


def get_db_connection():
    return psycopg2.connect(
        host=os.getenv("DB_HOST"),
        port=int(os.getenv("DB_PORT", "5432")),
        database=os.getenv("DB_NAME"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        options="-c search_path=ad_performance,public"
    )


def get_all_accounts():
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT tiktok_api_account_id, account_name, access_token
                FROM ad_performance.tiktok_child_tokens
                WHERE access_token IS NOT NULL
                ORDER BY tiktok_api_account_id
            """)
            return [
                {"account_id": row[0], "account_name": row[1], "access_token": row[2]}
                for row in cursor.fetchall()
            ]
    finally:
        conn.close()


def get_account_by_id(account_id: str):
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT tiktok_api_account_id, account_name, access_token
                FROM ad_performance.tiktok_child_tokens
                WHERE tiktok_api_account_id = %s AND access_token IS NOT NULL
            """, (account_id,))
            row = cursor.fetchone()
            if row:
                return {"account_id": row[0], "account_name": row[1], "access_token": row[2]}
            return None
    finally:
        conn.close()


if __name__ == "__main__":
    print("=== DB 연결 테스트 ===")
    try:
        conn = get_db_connection()
        print("DB 연결 성공")
        conn.close()

        accounts = get_all_accounts()
        print(f"계정 수: {len(accounts)}")
    except Exception as e:
        print(f"에러: {e}")
