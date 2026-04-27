# TikTok Ads 성과 데이터 수집

TikTok Business API를 통해 광고 성과 데이터를 수집하고 DB에 적재하는 파이프라인입니다.

## 프로젝트 구조

```
backend/
  conn.py                        # DB 연결, 계정 조회
  scheduler/
    daily_sync.py                # 일간 성과 데이터 수집 스케줄러
    hourly_sync.py               # 시간별 성과 데이터 수집 스케줄러
    fix_daily.py                 # 일간 데이터 보정
    fix_hourly.py                # 시간별 데이터 보정
    sync_child_accounts.py       # 하위 계정 동기화
  data-init/
    format-daily.py              # 일간 데이터 backfill
    format-hourly.py             # 시간별 데이터 backfill
    forward-hourly.py            # 시간별 데이터 forward fill
  tmp/
    fetch-ads.py                 # 광고소재 raw JSON 조회
    fetch-daily.py               # 일간 raw 데이터 조회
    fetch-ad-approval.py         # 광고소재 심사 상태 조회
    toggle-campaign.py           # 캠페인 상태 조회/토글
    toggle-adgroup.py            # 광고그룹 상태 조회/토글
    toggle-ad.py                 # 광고소재 상태 조회/토글
```

## TikTok API 엔드포인트

**BASE URL**: `https://business-api.tiktok.com/open_api/v1.3`

### 1. 캠페인 (Campaign)

| Method | 엔드포인트 | 용도 |
|--------|-----------|------|
| GET | `/campaign/get/` | 캠페인 목록/상태 조회 ★ |
| POST | `/campaign/create/` | 캠페인 생성 |
| POST | `/campaign/update/` | 캠페인 수정 |
| POST | `/campaign/status/update/` | 캠페인 상태 변경 (ENABLE/DISABLE) ★ |

### 2. 광고그룹 (Ad Group)

| Method | 엔드포인트 | 용도 |
|--------|-----------|------|
| GET | `/adgroup/get/` | 광고그룹 목록/상태 조회 ★ |
| POST | `/adgroup/create/` | 광고그룹 생성 |
| POST | `/adgroup/update/` | 광고그룹 수정 |
| POST | `/adgroup/status/update/` | 광고그룹 상태 변경 ★ |

### 3. 광고소재 (Ad)

| Method | 엔드포인트 | 용도 |
|--------|-----------|------|
| GET | `/ad/get/` | 광고소재 목록/상태/심사 조회 ★ |
| POST | `/ad/create/` | 광고소재 생성 |
| POST | `/ad/update/` | 광고소재 수정 |
| POST | `/ad/status/update/` | 광고소재 상태 변경 ★ |

### 4. 리포트 (Report)

| Method | 엔드포인트 | 용도 |
|--------|-----------|------|
| GET | `/report/integrated/get/` | 통합 성과 지표 조회 (daily/hourly) ★ |
| POST | `/report/task/create/` | 비동기 리포트 태스크 생성 |
| GET | `/report/task/check/` | 비동기 리포트 태스크 상태 확인 |

### 5. 파일 (File)

| Method | 엔드포인트 | 용도 |
|--------|-----------|------|
| POST | `/file/image/ad/upload/` | 이미지 업로드 |
| POST | `/file/video/ad/upload/` | 동영상 업로드 |
| GET | `/file/video/ad/info/` | 동영상 정보 조회 |
| GET | `/file/video/ad/search/` | 동영상 검색 |

### 6. 픽셀 (Pixel)

| Method | 엔드포인트 | 용도 |
|--------|-----------|------|
| GET | `/pixel/list/` | 픽셀 목록 조회 |
| POST | `/pixel/create/` | 픽셀 생성 |
| POST | `/pixel/track/` | 픽셀 이벤트 전송 |
| GET | `/pixel/event/stats/` | 픽셀 이벤트 통계 |

### 7. 오디언스 (Audience)

| Method | 엔드포인트 | 용도 |
|--------|-----------|------|
| GET | `/dmp/custom_audience/list/` | 커스텀 오디언스 목록 |
| POST | `/dmp/custom_audience/create/` | 커스텀 오디언스 생성 |
| POST | `/dmp/custom_audience/lookalike/create/` | 유사 오디언스 생성 |
| GET | `/dmp/saved_audience/list/` | 저장된 오디언스 목록 |

### 8. 비즈니스 센터 (BC)

| Method | 엔드포인트 | 용도 |
|--------|-----------|------|
| GET | `/bc/asset/get/` | 하위 계정(광고주) 목록 조회 ★ |
| GET | `/bc/balance/get/` | BC 잔액 조회 |
| POST | `/bc/advertiser/create/` | 광고주 계정 생성 |

### 9. 인증 (Auth)

| Method | 엔드포인트 | 용도 |
|--------|-----------|------|
| POST | `/oauth2/access_token/` | 액세스 토큰 발급 |
| GET | `/oauth2/advertiser/get/` | 인가된 광고주 목록 |

### 10. 타겟팅 도구 (Tools)

| Method | 엔드포인트 | 용도 |
|--------|-----------|------|
| GET | `/tool/interest_category/` | 관심사 카테고리 목록 |
| GET | `/tool/region/` | 지역 목록 |
| GET | `/tool/language/` | 언어 목록 |
| POST | `/tool/targeting_search/` | 타겟팅 검색 |

> ★ 현재 프로젝트에서 사용 중인 엔드포인트
>
> 전체 엔드포인트 목록: [TikTok Business API 공식 문서](https://business-api.tiktok.com/portal/docs)

### 주요 status 값

**operation_status** (직접 설정):
- `ENABLE` / `DISABLE` / `DELETE`

**secondary_status** (TikTok 시스템 판단):
- `AD_STATUS_DELIVERY_OK` — 정상 게재 중
- `AD_STATUS_AUDIT` — 심사 중
- `AD_STATUS_AUDIT_DENY` — 심사 거절
- `AD_STATUS_ADGROUP_DISABLE` — 광고그룹 비활성으로 중단
- `AD_STATUS_CAMPAIGN_DISABLE` — 캠페인 비활성으로 중단

## 환경 설정

```bash
cp backend/.env.example backend/.env
# .env에 TIKTOK_ACCESS_TOKEN, DB 연결 정보 입력
```

## tmp/ 스크립트 사용법

임시 조회/제어 스크립트입니다. 운영 환경이 아닌 로컬에서 직접 실행합니다.

```bash
# 광고소재 심사 상태 조회
uv run python tmp/fetch-ad-approval.py --account-id {account_id}

# 일간 raw 데이터 조회
uv run python tmp/fetch-daily.py --account-id {account_id}

# 광고소재 raw JSON 조회
uv run python tmp/fetch-ads.py --account-id {account_id}

# 캠페인 목록 조회
uv run python tmp/toggle-campaign.py --account-id {account_id}

# 광고그룹 상태 변경
uv run python tmp/toggle-adgroup.py --account-id {account_id} --adgroup-id {adgroup_id} --action pause

# 광고소재 상태 변경
uv run python tmp/toggle-ad.py --account-id {account_id} --ad-id {ad_id} --action pause
```

## 스케줄러 실행

```bash
# 일간 데이터 수집
uv run python backend/scheduler/daily_sync.py

# 시간별 데이터 수집
uv run python backend/scheduler/hourly_sync.py

# 하위 계정 동기화
uv run python backend/scheduler/sync_child_accounts.py
```
