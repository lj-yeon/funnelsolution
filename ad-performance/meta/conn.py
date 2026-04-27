import os
import psycopg2
from dotenv import load_dotenv

load_dotenv()


def get_db_connection():
    """DB 연결 생성"""
    return psycopg2.connect(
        host=os.getenv("DB_HOST"),
        port=int(os.getenv("DB_PORT", "5432")),
        database=os.getenv("DB_NAME"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        options="-c search_path=ad_performance,public"
    )


def get_all_child_accounts():
    """모든 하위 계정 조회

    Returns:
        list: [{"account_id": "act_xxx", "account_name": "...", "token": "..."}, ...]
    """
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT meta_api_account_id, account_name, token
                FROM ad_performance.meta_child_tokens
                WHERE token IS NOT NULL
                ORDER BY meta_api_account_id
            """)
            return [
                {"account_id": row[0], "account_name": row[1], "token": row[2]}
                for row in cursor.fetchall()
            ]
    finally:
        conn.close()


def get_account_by_id(account_id):
    """특정 계정 조회"""
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT meta_api_account_id, account_name, token
                FROM ad_performance.meta_child_tokens
                WHERE meta_api_account_id = %s AND token IS NOT NULL
            """, (account_id,))
            row = cursor.fetchone()
            if row:
                return {"account_id": row[0], "account_name": row[1], "token": row[2]}
            return None
    finally:
        conn.close()


if __name__ == "__main__":
    print("=== DB 연결 테스트 ===")
    try:
        conn = get_db_connection()
        print("DB 연결 성공")
        conn.close()
    except Exception as e:
        print(f"DB 연결 실패: {e}")
