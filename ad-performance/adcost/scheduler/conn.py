import os
import psycopg2
import pymysql
from dotenv import load_dotenv

load_dotenv()


def get_supabase_connection():
    """Supabase PostgreSQL 연결 (읽기 전용)"""
    return psycopg2.connect(
        host=os.getenv("DB_HOST"),
        port=int(os.getenv("DB_PORT", "6543")),
        database=os.getenv("DB_NAME"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        options="-c search_path=ad_performance,public",
        sslmode="require"
    )


def get_mysql_connection():
    """MySQL funnelsolution DB 연결 (쓰기)"""
    return pymysql.connect(
        host=os.getenv("MYSQL_HOST"),
        port=int(os.getenv("MYSQL_PORT", "3306")),
        database=os.getenv("MYSQL_DATABASE"),
        user=os.getenv("MYSQL_USER"),
        password=os.getenv("MYSQL_PASSWORD"),
        charset="utf8mb4",
        cursorclass=pymysql.cursors.DictCursor
    )
