import os
import sys
import json
import logging
import psycopg2
import requests
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta
from io import StringIO
from logging.handlers import RotatingFileHandler
from dotenv import load_dotenv
from facebook_business.api import FacebookAdsApi
from facebook_business.adobjects.user import User

# .env 파일 로드
load_dotenv()

# Constants for data collection
API_URL = "https://graph.facebook.com/v21.0"
DAILY_BATCH_DAYS = 30
HOURLY_BATCH_DAYS = 10
MAX_CONSECUTIVE_EMPTY = 3


# 로깅 설정
def setup_logging():
    """로깅 설정 초기화"""
    log_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "logs")
    os.makedirs(log_dir, exist_ok=True)

    log_file = os.path.join(log_dir, "update_child_token.log")

    # 로거 설정
    logger = logging.getLogger("update_child_token")
    logger.setLevel(logging.INFO)

    # 기존 핸들러 제거 (중복 방지)
    logger.handlers.clear()

    # 파일 핸들러 (10MB, 30개 백업)
    file_handler = RotatingFileHandler(
        log_file,
        maxBytes=10 * 1024 * 1024,  # 10MB
        backupCount=30
    )
    file_handler.setLevel(logging.INFO)
    file_formatter = logging.Formatter("%(asctime)s [%(levelname)s] %(message)s")
    file_handler.setFormatter(file_formatter)

    # 콘솔 핸들러
    console_handler = logging.StreamHandler(sys.stdout)
    console_handler.setLevel(logging.INFO)
    console_formatter = logging.Formatter("%(message)s")
    console_handler.setFormatter(console_formatter)

    logger.addHandler(file_handler)
    logger.addHandler(console_handler)

    return logger


def get_db_connection():
    """DB 연결 생성"""
    return psycopg2.connect(
        host=os.getenv("DB_HOST", "aws-1-ap-southeast-1.pooler.supabase.com"),
        port=int(os.getenv("DB_PORT", "5432")),
        database=os.getenv("DB_NAME", "postgres"),
        user=os.getenv("DB_USER", "postgres.smiowluobhwwoavdiexw"),
        password=os.getenv("DB_PASSWORD", "SjBJSNWfkrDxzAUx"),
        options="-c search_path=ad_performance,public"
    )


def get_all_parent_tokens():
    """부모 토큰 목록 조회

    Returns:
        list: [(account_id, account_name, token), ...]
    """
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT account_id, account_name, token
                FROM ad_performance.meta_parent_tokens
                WHERE token IS NOT NULL
            """)
            return cursor.fetchall()
    finally:
        conn.close()


def get_child_accounts(token):
    """부모 토큰으로 하위 광고 계정 목록 조회

    Args:
        token: Meta API 액세스 토큰 (부모 계정)

    Returns:
        list: [{"id": "act_xxx", "name": "계정명"}, ...]
    """
    try:
        FacebookAdsApi.init(access_token=token)
        me = User(fbid='me')
        ad_accounts = me.get_ad_accounts(fields=['id', 'name'])

        accounts = []
        for account in ad_accounts:
            accounts.append({
                "id": account.get('id'),
                "name": account.get('name', '')
            })

        return accounts

    except Exception as e:
        raise Exception(f"하위 계정 조회 실패: {e}")


def upsert_child_account(product_name, account_name, account_id, parent_id, token):
    """하위 계정 정보 UPSERT

    Args:
        product_name: 제품명
        account_name: 계정명
        account_id: Meta 계정 ID (act_xxx)
        parent_id: 부모 계정 ID
        token: 액세스 토큰 (부모의 토큰)

    Returns:
        bool: 새로 추가되었으면 True
    """
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                INSERT INTO ad_performance.meta_child_tokens
                    (product_name, account_name, meta_api_account_id,
                     meta_api_parent_id, token)
                VALUES (%s, %s, %s, %s, %s)
                ON CONFLICT (meta_api_account_id)
                DO UPDATE SET
                    product_name = EXCLUDED.product_name,
                    account_name = EXCLUDED.account_name,
                    token = EXCLUDED.token,
                    updated_at = NOW()
                RETURNING (xmax = 0) AS is_new
            """, (product_name, account_name, account_id, parent_id, token))

            is_new = cursor.fetchone()[0]
            conn.commit()
            return is_new

    except Exception as e:
        conn.rollback()
        raise Exception(f"하위 계정 저장 실패: {e}")
    finally:
        conn.close()


def escape(value) -> str:
    """CSV 이스케이프 처리"""
    if value is None:
        return "\\N"
    if isinstance(value, (dict, list)):
        return json.dumps(value, ensure_ascii=False).replace("\\", "\\\\").replace("\t", "\\t").replace("\n", "\\n")
    return str(value).replace("\\", "\\\\").replace("\t", "\\t").replace("\n", "\\n")


def save_daily_to_db(rows: list, account_id: str) -> int:
    """Daily 데이터를 DB에 저장 (temp table + COPY 패턴)"""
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
            cur.execute("CREATE TEMP TABLE tmp (LIKE ad_performance.meta_daily_perform INCLUDING ALL) ON COMMIT DROP")
            cur.copy_from(buffer, "tmp", columns=cols)
            cur.execute(f"""
                INSERT INTO ad_performance.meta_daily_perform ({','.join(cols)})
                SELECT {','.join(cols)} FROM tmp
                ON CONFLICT (account_id, ad_id, date) DO UPDATE SET
                    {','.join(f'{c}=EXCLUDED.{c}' for c in cols if c not in ('account_id','ad_id','date'))}
            """)
        conn.commit()
        return len(rows)
    except Exception as e:
        conn.rollback()
        raise Exception(f"Daily 데이터 저장 실패 ({account_id}): {e}")
    finally:
        conn.close()


def collect_historical_daily(account: dict, end_date: str) -> dict:
    """신규 계정의 Daily 과거 데이터 수집

    Args:
        account: {"account_id": "act_xxx", "account_name": "...", "token": "..."}
        end_date: 종료일 (YYYY-MM-DD)

    Returns:
        {"success": bool, "total_records": int, "error": str}
    """
    account_id = account["account_id"]
    account_name = account.get("account_name", account_id)
    token = account["token"]

    current_end = datetime.strptime(end_date, "%Y-%m-%d")
    consecutive_empty = 0
    total_records = 0

    print(f"  📅 [{account_name}] Daily 데이터 수집 시작...")

    try:
        while consecutive_empty < MAX_CONSECUTIVE_EMPTY:
            frdate = (current_end - timedelta(days=DAILY_BATCH_DAYS - 1)).strftime("%Y-%m-%d")
            todate = current_end.strftime("%Y-%m-%d")

            print(f"    [{frdate} ~ {todate}] 조회중...", end=" ")

            # API 호출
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
            hit_limit = False

            while url:
                result = requests.get(url, params=params).json()
                if "error" in result:
                    error_code = result['error'].get('code')
                    error_msg = result['error'].get('message', 'Unknown error')
                    if error_code == 3018:
                        print(f"⏹️  37개월 제한 도달 - 정상 종료")
                        hit_limit = True
                        break
                    print(f"❌ API 오류: {error_msg}")
                    return {"success": False, "total_records": total_records, "error": error_msg}

                all_data.extend(result.get("data", []))
                url = result.get("paging", {}).get("next")
                params = None  # 페이징 시에는 params 제거

            if hit_limit:
                break

            # 데이터 변환
            rows = [{
                "account_id": account_id,
                "account_name": account_name,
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

            # DB 저장
            if rows:
                saved = save_daily_to_db(rows, account_id)
                total_records += saved
                consecutive_empty = 0
                print(f"✅ {saved}건 저장")
            else:
                consecutive_empty += 1
                print(f"⚠️  데이터 없음 (연속 {consecutive_empty}회)")

            # 다음 배치로 이동
            current_end -= timedelta(days=DAILY_BATCH_DAYS)

        print(f"  ✅ Daily 완료: 총 {total_records}건")
        return {"success": True, "total_records": total_records, "error": None}

    except Exception as e:
        print(f"  ❌ Daily 수집 실패: {e}")
        return {"success": False, "total_records": total_records, "error": str(e)}


def extract_hour(hourly_str: str) -> int:
    """시간 문자열에서 hour 추출: 00:00:00 - 00:59:59 → 0"""
    return int(hourly_str.split(":")[0])


def save_hourly_to_db(rows: list, account_id: str) -> int:
    """Hourly 데이터를 DB에 저장 (temp table + COPY 패턴)"""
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
            cur.execute("CREATE TEMP TABLE tmp (LIKE ad_performance.meta_hourly_perform INCLUDING ALL) ON COMMIT DROP")
            cur.copy_from(buffer, "tmp", columns=cols)
            cur.execute(f"""
                INSERT INTO ad_performance.meta_hourly_perform ({','.join(cols)})
                SELECT {','.join(cols)} FROM tmp
                ON CONFLICT (account_id, ad_id, date, hour) DO UPDATE SET
                    {','.join(f'{c}=EXCLUDED.{c}' for c in cols if c not in ('account_id','ad_id','date','hour'))}
            """)
        conn.commit()
        return len(rows)
    except Exception as e:
        conn.rollback()
        raise Exception(f"Hourly 데이터 저장 실패 ({account_id}): {e}")
    finally:
        conn.close()


def collect_historical_hourly(account: dict, end_date: str) -> dict:
    """신규 계정의 Hourly 과거 데이터 수집

    Args:
        account: {"account_id": "act_xxx", "account_name": "...", "token": "..."}
        end_date: 종료일 (YYYY-MM-DD)

    Returns:
        {"success": bool, "total_records": int, "error": str}
    """
    account_id = account["account_id"]
    account_name = account.get("account_name", account_id)
    token = account["token"]

    current_end = datetime.strptime(end_date, "%Y-%m-%d")
    consecutive_empty = 0
    total_records = 0

    print(f"  ⏰ [{account_name}] Hourly 데이터 수집 시작...")

    try:
        while consecutive_empty < MAX_CONSECUTIVE_EMPTY:
            frdate = (current_end - timedelta(days=HOURLY_BATCH_DAYS - 1)).strftime("%Y-%m-%d")
            todate = current_end.strftime("%Y-%m-%d")

            print(f"    [{frdate} ~ {todate}] 조회중...", end=" ")

            # API 호출
            params = {
                "access_token": token,
                "level": "ad",
                "breakdowns": "hourly_stats_aggregated_by_advertiser_time_zone",
                "time_range": json.dumps({"since": frdate, "until": todate}),
                "time_increment": 1,
                "fields": "ad_id,ad_name,campaign_id,campaign_name,adset_id,adset_name,date_start,impressions,clicks,spend,ctr,cpc,cpm,actions,conversions",
                "limit": 500,
            }

            all_data = []
            url = f"{API_URL}/{account_id}/insights"
            hit_limit = False

            while url:
                result = requests.get(url, params=params).json()
                if "error" in result:
                    error_code = result['error'].get('code')
                    error_msg = result['error'].get('message', 'Unknown error')
                    if error_code == 3018:
                        print(f"⏹️  37개월 제한 도달 - 정상 종료")
                        hit_limit = True
                        break
                    print(f"❌ API 오류: {error_msg}")
                    return {"success": False, "total_records": total_records, "error": error_msg}

                all_data.extend(result.get("data", []))
                url = result.get("paging", {}).get("next")
                params = None  # 페이징 시에는 params 제거

            if hit_limit:
                break

            # 데이터 변환
            rows = [{
                "account_id": account_id,
                "account_name": account_name,
                "ad_id": r.get("ad_id"),
                "ad_code": r.get("ad_name"),
                "date": r.get("date_start"),
                "hour": extract_hour(r.get("hourly_stats_aggregated_by_advertiser_time_zone", "00:00:00")),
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
                "actions": r.get("actions"),
                "conversions": r.get("conversions"),
            } for r in all_data]

            # DB 저장
            if rows:
                saved = save_hourly_to_db(rows, account_id)
                total_records += saved
                consecutive_empty = 0
                print(f"✅ {saved}건 저장")
            else:
                consecutive_empty += 1
                print(f"⚠️  데이터 없음 (연속 {consecutive_empty}회)")

            # 다음 배치로 이동
            current_end -= timedelta(days=HOURLY_BATCH_DAYS)

        print(f"  ✅ Hourly 완료: 총 {total_records}건")
        return {"success": True, "total_records": total_records, "error": None}

    except Exception as e:
        print(f"  ❌ Hourly 수집 실패: {e}")
        return {"success": False, "total_records": total_records, "error": str(e)}


def process_new_account(account: dict, end_date: str) -> dict:
    """신규 계정의 과거 데이터 수집 (Daily + Hourly)

    Args:
        account: {"account_id": "act_xxx", "account_name": "...", "token": "..."}
        end_date: 종료일 (YYYY-MM-DD)

    Returns:
        {"account_id": str, "account_name": str, "success": bool,
         "daily_records": int, "hourly_records": int, "error": str}
    """
    account_id = account["account_id"]
    account_name = account.get("account_name", account_id)

    print(f"\n{'='*80}")
    print(f"🔄 [{account_name}] ({account_id}) 과거 데이터 수집 시작")
    print(f"{'='*80}")

    result = {
        "account_id": account_id,
        "account_name": account_name,
        "success": False,
        "daily_records": 0,
        "hourly_records": 0,
        "error": None
    }

    try:
        errors = []

        # Daily 데이터 수집
        daily_result = collect_historical_daily(account, end_date)
        result["daily_records"] = daily_result.get("total_records", 0)
        if not daily_result.get("success"):
            errors.append(f"Daily: {daily_result.get('error')}")
            print(f"⚠️  [{account_name}] Daily 수집 실패 - Hourly는 계속 진행")

        # Hourly 데이터 수집 (Daily 결과와 무관하게 실행)
        hourly_result = collect_historical_hourly(account, end_date)
        result["hourly_records"] = hourly_result.get("total_records", 0)
        if not hourly_result.get("success"):
            errors.append(f"Hourly: {hourly_result.get('error')}")

        # 결과 판정
        result["success"] = result["daily_records"] > 0 or result["hourly_records"] > 0
        if errors:
            result["error"] = " | ".join(errors)
        print(f"{'✅' if result['success'] else '❌'} [{account_name}] 완료 - Daily: {result['daily_records']}건, Hourly: {result['hourly_records']}건")
        return result

    except Exception as e:
        result["error"] = str(e)
        print(f"❌ [{account_name}] 예외 발생: {e}")
        return result


def sync_accounts_from_parents():
    """meta_parent_tokens의 부모 토큰으로 하위 계정 동기화

    새로 추가된 부모 계정이 있으면 하위 계정을 meta_child_tokens에 자동 추가

    Returns:
        list: 새로 추가된 계정 리스트 [{"account_id": "act_xxx", "account_name": "...", "parent_id": "...", "token": "..."}, ...]
    """
    try:
        parents = get_all_parent_tokens()

        if not parents:
            print("부모 계정이 없습니다.")
            return []

        new_accounts = 0
        updated_accounts = 0
        new_account_list = []  # 새로 추가된 계정 리스트
        total_api_accounts = 0  # API에서 조회된 전체 계정 수
        total_saved_accounts = 0  # 실제 DB에 저장된 계정 수

        print(f"\n총 {len(parents)}개 부모 계정에서 하위 계정을 동기화합니다...\n")

        for parent_idx, (parent_account_id, parent_name, token) in enumerate(parents, 1):
            print(f"[{parent_idx}/{len(parents)}] [{parent_name}] ({parent_account_id})")

            try:
                # API 호출 - 하위 계정 조회
                accounts = get_child_accounts(token)
                api_count = len(accounts)
                total_api_accounts += api_count

                print(f"  📊 API 응답: {api_count}개 하위 계정 발견")
                print(f"  💾 DB 저장 시작...")

                saved_count = 0
                for idx, account in enumerate(accounts, 1):
                    account_id = account['id']
                    account_name = account['name']

                    # DB 저장 (parent의 token을 child에 할당)
                    is_new = upsert_child_account(
                        product_name=account_name,
                        account_name=account_name,
                        account_id=account_id,
                        parent_id=parent_account_id,
                        token=token  # ← 부모의 토큰을 자식에게 할당
                    )

                    saved_count += 1
                    total_saved_accounts += 1

                    if is_new:
                        new_accounts += 1
                        new_account_list.append({
                            "account_id": account_id,
                            "account_name": account_name,
                            "parent_id": parent_account_id,
                            "token": token
                        })
                        print(f"    [{idx:2d}/{api_count}] 🆕 새 계정 추가: {account_name} ({account_id})")
                    else:
                        updated_accounts += 1
                        print(f"    [{idx:2d}/{api_count}] ♻️  토큰 업데이트: {account_name} ({account_id})")

                print(f"  ✅ 완료: API {api_count}개 → DB 저장 {saved_count}개")

                if api_count != saved_count:
                    print(f"  ⚠️  주의: API 응답({api_count})과 DB 저장({saved_count}) 개수 불일치")
                print()

            except Exception as e:
                print(f"  ❌ 부모 {parent_name} 동기화 실패: {e}\n")
                import traceback
                traceback.print_exc()
                continue

        print("="*80)
        print(f"동기화 완료 요약:")
        print(f"  📂 처리한 부모 계정: {len(parents)}개")
        print(f"  📊 API에서 조회된 총 계정: {total_api_accounts}개")
        print(f"  💾 DB에 저장된 총 계정: {total_saved_accounts}개")
        print(f"     ㄴ 🆕 새로 추가: {new_accounts}개")
        print(f"     ㄴ ♻️  토큰 업데이트: {updated_accounts}개")

        if total_api_accounts != total_saved_accounts:
            diff = total_api_accounts - total_saved_accounts
            print(f"  ⚠️  불일치: {diff}개 계정이 저장되지 않음")
        print("="*80)

        return new_account_list

    except Exception as e:
        print(f"❌ 계정 동기화 실패: {e}")
        import traceback
        traceback.print_exc()
        return []


if __name__ == "__main__":
    # 로깅 초기화
    logger = setup_logging()

    print("\n" + "="*80)
    print("Meta Parent Token → Child Token 동기화")
    print("="*80)

    logger.info("=" * 80)
    logger.info("Meta Parent Token → Child Token 동기화 시작")
    logger.info("=" * 80)

    try:
        # DB 연결 테스트
        conn = get_db_connection()
        conn.close()
        print("✅ DB 연결 성공\n")
        logger.info("DB 연결 성공")

        # 동기화 실행
        new_account_list = sync_accounts_from_parents()

        # 새 계정 데이터 수집
        if new_account_list:
            print(f"\n{'='*80}")
            print(f"🔄 새로 추가된 {len(new_account_list)}개 계정의 과거 데이터 수집 시작...")
            print(f"{'='*80}")

            logger.info(f"새로 추가된 계정 {len(new_account_list)}개 발견 - 과거 데이터 수집 시작")

            end_date = datetime.now().strftime("%Y-%m-%d")

            # 병렬 처리
            success_count = 0
            failed_count = 0
            total_daily = 0
            total_hourly = 0

            with ThreadPoolExecutor(max_workers=min(len(new_account_list), 5)) as executor:
                # 모든 계정에 대해 작업 제출
                futures = {
                    executor.submit(process_new_account, account, end_date): account
                    for account in new_account_list
                }

                # 완료된 작업 처리
                for future in as_completed(futures):
                    account = futures[future]
                    try:
                        result = future.result()

                        if result["success"]:
                            success_count += 1
                            total_daily += result["daily_records"]
                            total_hourly += result["hourly_records"]
                        else:
                            failed_count += 1

                    except Exception as e:
                        failed_count += 1
                        print(f"❌ [{account['account_name']}] 처리 중 예외: {e}")

            # 최종 요약
            print(f"\n{'='*80}")
            print(f"과거 데이터 수집 완료 요약:")
            print(f"  ✅ 성공: {success_count}개")
            print(f"  ❌ 실패: {failed_count}개")
            print(f"  📊 Daily 총 레코드: {total_daily:,}건")
            print(f"  ⏰ Hourly 총 레코드: {total_hourly:,}건")
            print(f"{'='*80}")

            logger.info(f"과거 데이터 수집 완료 - 성공: {success_count}개, 실패: {failed_count}개")
            logger.info(f"Daily: {total_daily:,}건, Hourly: {total_hourly:,}건")

        print("\n✅ 스크립트 실행 완료")
        logger.info("스크립트 실행 완료")
        logger.info("=" * 80)
        sys.exit(0)

    except Exception as e:
        print(f"\n❌ 스크립트 실행 실패: {e}")
        logger.error(f"스크립트 실행 실패: {e}")
        import traceback
        traceback.print_exc()
        logger.error(traceback.format_exc())
        sys.exit(1)
