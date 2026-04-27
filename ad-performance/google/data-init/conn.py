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


def get_all_google_accounts():
    """모든 활성 Google Ads 계정 조회 (Parent-Child JOIN)

    Returns:
        list: [
            {
                "customer_id": "1010598329",
                "account_name": "GA_아이틱스_PMS_01",
                "parent_id": "4003382970",
                "credentials": {
                    "developer_token": "...",
                    "client_id": "...",
                    "client_secret": "...",
                    "refresh_token": "...",
                    "use_proto_plus": True
                }
            },
            ...
        ]
    """
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT
                    c.google_api_account_id as customer_id,
                    c.account_name,
                    c.google_api_parent_id as parent_id,
                    p.developer_token,
                    p.client_id,
                    p.client_secret,
                    p.refresh_token
                FROM ad_performance.google_child_tokens c
                JOIN ad_performance.google_parent_tokens p
                    ON c.google_api_parent_id = p.account_id
                WHERE c.is_active = true
                ORDER BY c.google_api_account_id
            """)
            return [
                {
                    "customer_id": row[0],
                    "account_name": row[1],
                    "parent_id": row[2],
                    "credentials": {
                        "developer_token": row[3],
                        "client_id": row[4],
                        "client_secret": row[5],
                        "refresh_token": row[6],
                        "use_proto_plus": True
                    }
                }
                for row in cursor.fetchall()
            ]
    finally:
        conn.close()


def get_account_by_id(customer_id):
    """특정 Google Ads 계정 조회"""
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT customer_id, account_name
                FROM ad_performance.google_accounts
                WHERE customer_id = %s AND is_active = true
            """, (customer_id,))
            row = cursor.fetchone()
            if row:
                return {"customer_id": row[0], "account_name": row[1]}
            return None
    finally:
        conn.close()


if __name__ == "__main__":
    print("=== DB 연결 테스트 ===")
    try:
        conn = get_db_connection()
        print("✅ DB 연결 성공")
        conn.close()
    except Exception as e:
        print(f"❌ DB 연결 실패: {e}")
