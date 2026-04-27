# Google Ads API Endpoints

## 개요

Google Ads API는 RESTful API가 아닌 **GoogleAdsService**를 통해 데이터를 조회하는 독특한 구조를 가지고 있습니다. 데이터 조회는 **GAQL (Google Ads Query Language)**이라는 SQL과 유사한 쿼리 언어를 사용합니다.

### 주요 특징
- **단일 엔드포인트**: `GoogleAdsService.SearchStream()` 또는 `GoogleAdsService.Search()`
- **쿼리 기반**: GAQL을 사용하여 필요한 리소스와 필드를 지정
- **계층 구조**: Customer → Campaign → Ad Group → Ad 순으로 구성
- **MCC 지원**: 여러 클라이언트 계정을 관리하는 MCC(Manager Account) 구조 지원

---

## 이 프로젝트에서 사용하는 API 요약

파일별로 어떤 Service와 리소스를 사용하는지 정리합니다.

| 파일 | Service | 리소스 / 동작 |
|------|---------|--------------|
| `daily_sync.py` | GoogleAdsService | `ad_group_ad`, `asset_group` (조회) |
| `hourly_sync.py` | GoogleAdsService | `ad_group_ad`, `asset_group` (조회) |
| `account_sync.py` | GoogleAdsService | `customer_client` (조회) |
| `fetch-ad-approval.py` | GoogleAdsService | `ad_group_ad` + `policy_summary` (조회) |
| `toggle-campaign.py` | GoogleAdsService, CampaignService | `campaign` 조회 + 상태 변경 |
| `toggle-adgroup.py` | GoogleAdsService, AdGroupService | `ad_group` 조회 + 상태 변경 |
| `toggle-ad.py` | GoogleAdsService, AdGroupAdService | `ad_group_ad` 조회 + 상태 변경 |
| `manage_accounts.py` | GoogleAdsService | `customer_client` (조회 + DB 등록) |

---

## 계층 구조

```
┌─────────────────────────────────────┐
│         MCC Account (Optional)       │
│      customer_client 리소스로 조회    │
└──────────────┬──────────────────────┘
               │
               ▼
┌─────────────────────────────────────┐
│          Customer Account            │
│      (customer 리소스)                │
│  - 계정 정보                           │
│  - 통화, 시간대                        │
│  - billing_setup                     │
│  - account_budget                    │
└──────────────┬──────────────────────┘
               │
               ▼
┌─────────────────────────────────────┐
│            Campaign                  │
│      (campaign 리소스)                │
│  - 캠페인 이름, 상태                   │
│  - 예산, 타겟팅 설정                   │
│  - 입찰 전략                          │
└──────────────┬──────────────────────┘
               │
               ▼
┌─────────────────────────────────────┐
│            Ad Group                  │
│      (ad_group 리소스)                │
│  - 광고 그룹 이름, 상태                │
│  - 입찰가                             │
└──────────────┬──────────────────────┘
               │
               ├──────────────────────┐
               ▼                      ▼
      ┌────────────────┐    ┌──────────────────┐
      │  Ad Group Ad   │    │ Ad Group Criterion│
      │ (광고)          │    │ (키워드, 타겟)     │
      └────────────────┘    └──────────────────┘
               │                      │
               └──────────┬───────────┘
                          ▼
                 ┌──────────────────┐
                 │     Metrics       │
                 │  (성과 지표)       │
                 │  - 노출, 클릭      │
                 │  - 전환, 비용      │
                 └──────────────────┘
```

---

## 주요 리소스

### 1. customer

**설명**: Google Ads 계정의 최상위 리소스로, 계정 정보와 설정을 포함합니다.

**주요 필드**:
- `customer.id`: 고객 ID (예: 1234567890)
- `customer.descriptive_name`: 계정 이름
- `customer.currency_code`: 통화 코드 (예: USD, KRW)
- `customer.time_zone`: 시간대 (예: Asia/Seoul)
- `customer.manager`: MCC 계정 여부

**GAQL 쿼리 예시**:
```sql
SELECT
  customer.id,
  customer.descriptive_name,
  customer.currency_code,
  customer.time_zone,
  customer.manager
FROM customer
WHERE customer.id = 1234567890
```

**사용 사례**:
- 계정 기본 정보 조회
- 통화 및 시간대 확인
- MCC 계정 여부 확인

---

### 2. customer_client (MCC 계정용)

**설명**: MCC(Manager Account)가 관리하는 하위 클라이언트 계정 목록을 조회합니다. MCC 계정에서만 사용 가능합니다.

**주요 필드**:
- `customer_client.client_customer`: 클라이언트 계정 리소스 이름
- `customer_client.id`: 클라이언트 계정 ID
- `customer_client.descriptive_name`: 클라이언트 계정 이름
- `customer_client.manager`: 클라이언트가 MCC인지 여부
- `customer_client.level`: 계정 계층 레벨
- `customer_client.status`: 계정 상태 (ENABLED, DISABLED 등)

**GAQL 쿼리 예시**:
```sql
SELECT
  customer_client.client_customer,
  customer_client.id,
  customer_client.descriptive_name,
  customer_client.manager,
  customer_client.level,
  customer_client.status
FROM customer_client
WHERE customer_client.status = 'ENABLED'
```

**account_sync.py에서 사용하는 쿼리** (level = 1로 직접 하위 계정만 조회):
```sql
SELECT
  customer_client.client_customer,
  customer_client.descriptive_name,
  customer_client.manager,
  customer_client.id,
  customer_client.status
FROM customer_client
WHERE customer_client.level = 1
```

**사용 사례**:
- MCC 계정에서 관리하는 모든 클라이언트 계정 조회
- 활성화된 클라이언트 계정만 필터링
- 계정 계층 구조 파악

---

### 3. campaign

**설명**: 광고 캠페인을 나타내는 리소스로, 예산, 타겟팅, 입찰 전략 등을 설정합니다.

**주요 필드**:
- `campaign.id`: 캠페인 ID
- `campaign.name`: 캠페인 이름
- `campaign.status`: 캠페인 상태 (ENABLED, PAUSED, REMOVED)
- `campaign.advertising_channel_type`: 광고 채널 타입 (SEARCH, DISPLAY, VIDEO 등)
- `campaign.bidding_strategy_type`: 입찰 전략 (TARGET_CPA, MAXIMIZE_CONVERSIONS 등)
- `campaign.budget`: 예산 설정

**GAQL 쿼리 예시**:
```sql
SELECT
  campaign.id,
  campaign.name,
  campaign.status,
  campaign.advertising_channel_type,
  campaign.bidding_strategy_type,
  metrics.impressions,
  metrics.clicks,
  metrics.cost_micros
FROM campaign
WHERE campaign.status = 'ENABLED'
  AND segments.date DURING LAST_30_DAYS
ORDER BY metrics.impressions DESC
LIMIT 100
```

**사용 사례**:
- 활성화된 캠페인 목록 조회
- 캠페인별 성과 지표 확인
- 특정 기간의 캠페인 데이터 분석

---

### 4. ad_group

**설명**: 캠페인 내의 광고 그룹으로, 관련된 광고와 키워드를 그룹화합니다.

**주요 필드**:
- `ad_group.id`: 광고 그룹 ID
- `ad_group.name`: 광고 그룹 이름
- `ad_group.status`: 광고 그룹 상태
- `ad_group.campaign`: 상위 캠페인 리소스 이름
- `ad_group.cpc_bid_micros`: CPC 입찰가 (마이크로 단위)

**GAQL 쿼리 예시**:
```sql
SELECT
  campaign.name,
  ad_group.id,
  ad_group.name,
  ad_group.status,
  ad_group.cpc_bid_micros,
  metrics.impressions,
  metrics.clicks,
  metrics.conversions
FROM ad_group
WHERE campaign.id = 12345678
  AND ad_group.status = 'ENABLED'
  AND segments.date DURING LAST_7_DAYS
```

**사용 사례**:
- 특정 캠페인의 광고 그룹 조회
- 광고 그룹별 입찰가 확인
- 광고 그룹 성과 비교

---

### 5. ad_group_ad

**설명**: 광고 그룹 내의 실제 광고를 나타냅니다. 광고 소재(텍스트, 이미지, 동영상 등)를 포함합니다.

**주요 필드**:
- `ad_group_ad.ad.id`: 광고 ID
- `ad_group_ad.status`: 광고 상태
- `ad_group_ad.ad.type`: 광고 타입 (RESPONSIVE_SEARCH_AD, IMAGE_AD 등)
- `ad_group_ad.ad.final_urls`: 최종 도착 URL
- `ad_group_ad.ad.responsive_search_ad.headlines`: 반응형 검색 광고 제목
- `ad_group_ad.ad.responsive_search_ad.descriptions`: 반응형 검색 광고 설명

**GAQL 쿼리 예시**:
```sql
SELECT
  campaign.name,
  ad_group.name,
  ad_group_ad.ad.id,
  ad_group_ad.status,
  ad_group_ad.ad.type,
  ad_group_ad.ad.final_urls,
  metrics.impressions,
  metrics.clicks,
  metrics.ctr
FROM ad_group_ad
WHERE ad_group.id = 987654321
  AND ad_group_ad.status IN ('ENABLED', 'PAUSED')
  AND segments.date DURING LAST_30_DAYS
```

**daily_sync.py / hourly_sync.py에서 사용하는 쿼리** (성과 데이터 수집용):
```sql
SELECT
  segments.date,
  campaign.id,
  campaign.name,
  campaign.status,
  ad_group.id,
  ad_group.name,
  ad_group.status,
  ad_group_ad.ad.id,
  ad_group_ad.ad.name,
  ad_group_ad.ad.type,
  ad_group_ad.status,
  ad_group_ad.ad.final_urls,
  metrics.impressions,
  metrics.clicks,
  metrics.interactions,
  metrics.conversions,
  metrics.cost_micros,
  metrics.ctr,
  metrics.average_cpc,
  metrics.conversions_value,
  metrics.conversions_from_interactions_rate,
  metrics.cost_per_conversion,
  metrics.value_per_conversion,
  metrics.all_conversions,
  metrics.all_conversions_value,
  metrics.all_conversions_from_interactions_rate,
  metrics.cross_device_conversions,
  metrics.view_through_conversions,
  metrics.engagement_rate,
  metrics.engagements,
  metrics.interaction_rate
FROM ad_group_ad
WHERE segments.date = '2024-01-15'
ORDER BY segments.date, campaign.id, ad_group.id, ad_group_ad.ad.id
```

**사용 사례**:
- 광고 그룹의 모든 광고 조회
- 광고별 성과 지표 확인
- 광고 소재 및 랜딩 페이지 분석

---

### 6. ad_group_ad.policy_summary (광고 심사 상태)

**설명**: `ad_group_ad`의 서브 필드로, 광고의 정책 심사 결과를 나타냅니다. 별도 리소스가 아니라 `ad_group_ad` 조회 시 SELECT 절에 포함하여 함께 가져옵니다.

**주요 필드**:
- `ad_group_ad.policy_summary.approval_status`: 전체 승인 상태
  - `APPROVED`: 승인됨
  - `APPROVED_LIMITED`: 일부 제한 조건부 승인
  - `DISAPPROVED`: 비승인
  - `AREA_OF_INTEREST_ONLY`: 관심 지역 전용
- `ad_group_ad.policy_summary.review_status`: 심사 진행 상태
  - `REVIEWED`: 심사 완료
  - `UNDER_REVIEW`: 심사 중
  - `ELIGIBLE_MAY_SERVE`: 게재 가능 (심사 대기 중)
- `ad_group_ad.policy_summary.policy_topic_entries`: 정책 위반 사유 목록 (비승인/제한 시)
  - `topic`: 위반 정책 항목명 (예: `ADULT_CONTENT`, `TRADEMARKS`)
  - `type`: 위반 타입 (예: `PROHIBITED`, `LIMITED`)

**GAQL 쿼리 예시** (fetch-ad-approval.py에서 사용):
```sql
SELECT
  campaign.id,
  campaign.name,
  campaign.status,
  ad_group.id,
  ad_group.name,
  ad_group.status,
  ad_group_ad.ad.id,
  ad_group_ad.ad.name,
  ad_group_ad.ad.type,
  ad_group_ad.status,
  ad_group_ad.ad.final_urls,
  ad_group_ad.policy_summary.approval_status,
  ad_group_ad.policy_summary.review_status,
  ad_group_ad.policy_summary.policy_topic_entries
FROM ad_group_ad
WHERE ad_group_ad.status != 'REMOVED'
ORDER BY campaign.id, ad_group.id, ad_group_ad.ad.id
```

**사용 사례**:
- 비승인/제한 광고 일괄 점검
- 정책 위반 사유 파악
- 광고 심사 모니터링

---

### 7. asset_group (PMAX 전용)

**설명**: Performance Max(PMAX) 캠페인에서 사용하는 에셋 그룹 리소스입니다. 일반 `ad_group_ad` 구조와 달리, PMAX 캠페인은 `asset_group` 단위로 광고 소재를 묶어 관리합니다. `daily_sync.py`와 `hourly_sync.py`에서 `ad_group_ad` 조회와 별도로 수집합니다.

**주요 필드**:
- `asset_group.id`: 에셋 그룹 ID
- `asset_group.name`: 에셋 그룹 이름
- `asset_group.status`: 에셋 그룹 상태 (ENABLED, PAUSED, REMOVED)
- `asset_group.final_urls`: 최종 도착 URL 목록

**GAQL 쿼리 예시** (daily_sync.py / hourly_sync.py에서 사용):
```sql
SELECT
  segments.date,
  campaign.id,
  campaign.name,
  campaign.status,
  asset_group.id,
  asset_group.name,
  asset_group.status,
  asset_group.final_urls,
  metrics.impressions,
  metrics.clicks,
  metrics.interactions,
  metrics.conversions,
  metrics.cost_micros,
  metrics.ctr,
  metrics.average_cpc,
  metrics.conversions_value,
  metrics.conversions_from_interactions_rate,
  metrics.cost_per_conversion,
  metrics.value_per_conversion,
  metrics.all_conversions,
  metrics.all_conversions_value,
  metrics.all_conversions_from_interactions_rate,
  metrics.cross_device_conversions,
  metrics.view_through_conversions,
  metrics.engagement_rate,
  metrics.engagements,
  metrics.interaction_rate
FROM asset_group
WHERE segments.date = '2024-01-15'
ORDER BY segments.date, campaign.id, asset_group.id
```

**참고**: `asset_group`에서 수집한 데이터는 `ad_type = 'ASSET_GROUP'`으로 표시하여 일반 광고 데이터와 동일한 테이블(`google_daily_perform`, `google_hourly_perform`)에 저장됩니다.

**사용 사례**:
- PMAX 캠페인 성과 데이터 수집
- PMAX 에셋 그룹별 성과 분석
- 일반 광고(ad_group_ad)와 병합하여 전체 성과 집계

---

### 8. ad_group_criterion

**설명**: 광고 그룹의 타겟팅 기준(키워드, 인구통계, 위치 등)을 나타냅니다.

**주요 필드**:
- `ad_group_criterion.criterion_id`: 기준 ID
- `ad_group_criterion.type`: 기준 타입 (KEYWORD, PLACEMENT, AGE_RANGE 등)
- `ad_group_criterion.keyword.text`: 키워드 텍스트 (키워드 타입인 경우)
- `ad_group_criterion.keyword.match_type`: 키워드 매치 타입 (EXACT, PHRASE, BROAD)
- `ad_group_criterion.status`: 기준 상태
- `ad_group_criterion.cpc_bid_micros`: 키워드별 CPC 입찰가

**GAQL 쿼리 예시**:
```sql
SELECT
  campaign.name,
  ad_group.name,
  ad_group_criterion.criterion_id,
  ad_group_criterion.keyword.text,
  ad_group_criterion.keyword.match_type,
  ad_group_criterion.status,
  ad_group_criterion.cpc_bid_micros,
  metrics.impressions,
  metrics.clicks,
  metrics.cost_micros,
  metrics.conversions
FROM ad_group_criterion
WHERE ad_group_criterion.type = 'KEYWORD'
  AND ad_group_criterion.status = 'ENABLED'
  AND segments.date DURING LAST_14_DAYS
ORDER BY metrics.clicks DESC
LIMIT 50
```

**사용 사례**:
- 키워드 목록 및 성과 조회
- 키워드별 입찰가 관리
- 성과가 좋은/나쁜 키워드 식별

---

### 9. account_budget

**설명**: 계정 레벨의 예산 설정으로, 전체 계정의 지출 한도를 관리합니다.

**주요 필드**:
- `account_budget.id`: 계정 예산 ID
- `account_budget.name`: 예산 이름
- `account_budget.amount_served_micros`: 사용된 예산 (마이크로 단위)
- `account_budget.approved_spending_limit_micros`: 승인된 지출 한도
- `account_budget.status`: 예산 상태

**GAQL 쿼리 예시**:
```sql
SELECT
  account_budget.id,
  account_budget.name,
  account_budget.amount_served_micros,
  account_budget.approved_spending_limit_micros,
  account_budget.status
FROM account_budget
WHERE account_budget.status = 'APPROVED'
```

**사용 사례**:
- 계정 전체 예산 조회
- 예산 소진율 모니터링
- 예산 한도 관리

---

### 10. billing_setup

**설명**: 계정의 결제 설정 정보를 나타냅니다.

**주요 필드**:
- `billing_setup.id`: 결제 설정 ID
- `billing_setup.status`: 결제 상태 (APPROVED, PENDING, CANCELLED)
- `billing_setup.payments_account`: 결제 계정 정보
- `billing_setup.start_date_time`: 결제 시작 날짜

**GAQL 쿼리 예시**:
```sql
SELECT
  billing_setup.id,
  billing_setup.status,
  billing_setup.payments_account,
  billing_setup.start_date_time
FROM billing_setup
WHERE billing_setup.status = 'APPROVED'
```

**사용 사례**:
- 결제 설정 상태 확인
- 결제 계정 정보 조회
- 결제 문제 트러블슈팅

---

### 11. metrics (성과 지표)

**설명**: metrics는 독립적인 리소스가 아니라, 다른 리소스(campaign, ad_group, ad_group_ad 등)와 함께 조회되는 **성과 데이터 필드**입니다.

**주요 필드**:
- `metrics.impressions`: 노출 수
- `metrics.clicks`: 클릭 수
- `metrics.ctr`: 클릭률 (Click-Through Rate)
- `metrics.cost_micros`: 비용 (마이크로 단위, 1,000,000 = 1 통화 단위)
- `metrics.conversions`: 전환 수
- `metrics.conversions_value`: 전환 가치
- `metrics.average_cpc`: 평균 CPC
- `metrics.average_cpm`: 평균 CPM (1,000회 노출당 비용)

**GAQL 쿼리 예시** (캠페인 성과):
```sql
SELECT
  campaign.id,
  campaign.name,
  metrics.impressions,
  metrics.clicks,
  metrics.ctr,
  metrics.cost_micros,
  metrics.conversions,
  metrics.conversions_value,
  metrics.average_cpc
FROM campaign
WHERE segments.date DURING LAST_30_DAYS
  AND campaign.status = 'ENABLED'
ORDER BY metrics.cost_micros DESC
```

**사용 사례**:
- 캠페인/광고 그룹/광고/키워드별 성과 분석
- ROI 계산
- 트렌드 분석

---

### 12. segments (세그먼트)

**설명**: segments는 데이터를 특정 기준으로 분할하여 조회할 때 사용하는 **분석 차원 필드**입니다.

**주요 필드**:
- `segments.date`: 날짜 (YYYY-MM-DD)
- `segments.week`: 주 (YYYY-MM-DD 형식, 주의 첫 날)
- `segments.month`: 월 (YYYY-MM-DD 형식, 월의 첫 날)
- `segments.day_of_week`: 요일 (MONDAY, TUESDAY 등)
- `segments.device`: 기기 타입 (MOBILE, DESKTOP, TABLET)
- `segments.ad_network_type`: 광고 네트워크 타입 (SEARCH, DISPLAY)

**GAQL 쿼리 예시** (날짜별 성과):
```sql
SELECT
  campaign.name,
  segments.date,
  segments.device,
  metrics.impressions,
  metrics.clicks,
  metrics.cost_micros
FROM campaign
WHERE campaign.id = 12345678
  AND segments.date DURING LAST_30_DAYS
ORDER BY segments.date DESC, segments.device
```

**GAQL 쿼리 예시** (요일별 분석):
```sql
SELECT
  segments.day_of_week,
  segments.device,
  metrics.impressions,
  metrics.clicks,
  metrics.conversions
FROM campaign
WHERE campaign.status = 'ENABLED'
  AND segments.date DURING LAST_90_DAYS
```

**사용 사례**:
- 날짜별 성과 트렌드 분석
- 기기별 성과 비교
- 요일/시간대별 패턴 파악

---

## MCC vs 일반 계정

### MCC (Manager Account)
- **정의**: 여러 Google Ads 계정을 중앙에서 관리하는 관리자 계정
- **용도**: 대행사, 대기업이 다수의 클라이언트/브랜드 계정을 관리
- **특징**:
  - `customer.manager = true`
  - `customer_client` 리소스 사용 가능
  - 하위 계정의 데이터를 통합 조회 가능
  - 계층 구조 지원 (MCC → 하위 MCC → 클라이언트 계정)

### 일반 계정 (Client Account)
- **정의**: 실제 광고를 운영하는 단일 계정
- **용도**: 개별 광고주가 직접 광고를 관리
- **특징**:
  - `customer.manager = false`
  - `customer_client` 리소스 사용 불가
  - 자신의 캠페인/광고 데이터만 조회 가능

### MCC 계정에서 하위 계정 데이터 조회 방법

**1단계**: MCC 계정의 하위 클라이언트 목록 조회
```sql
SELECT
  customer_client.id,
  customer_client.descriptive_name,
  customer_client.status
FROM customer_client
WHERE customer_client.status = 'ENABLED'
  AND customer_client.manager = false
```

**2단계**: 각 클라이언트 계정의 데이터 조회 (customer_id 파라미터로 지정)
```python
# 예시: Python 코드
for client_id in client_ids:
    # customer_id를 client_id로 지정하여 조회
    query = """
        SELECT
          campaign.id,
          campaign.name,
          metrics.impressions,
          metrics.clicks
        FROM campaign
        WHERE segments.date DURING LAST_30_DAYS
    """
    # GoogleAdsService.search(customer_id=client_id, query=query)
```

---

## GAQL 주요 문법

### SELECT 절
```sql
SELECT
  리소스.필드1,
  리소스.필드2,
  metrics.지표1,
  segments.차원1
FROM 리소스
```

### WHERE 절 (필터링)
```sql
WHERE campaign.status = 'ENABLED'
  AND segments.date DURING LAST_30_DAYS
  AND metrics.impressions > 1000
```

### 날짜 범위 지정
```sql
-- 상대적 날짜
segments.date DURING LAST_7_DAYS
segments.date DURING LAST_30_DAYS
segments.date DURING THIS_MONTH

-- 절대적 날짜
segments.date BETWEEN '2024-01-01' AND '2024-01-31'
```

### ORDER BY 및 LIMIT
```sql
ORDER BY metrics.clicks DESC
LIMIT 100
```

### 여러 조건 결합
```sql
WHERE campaign.status IN ('ENABLED', 'PAUSED')
  AND ad_group.status = 'ENABLED'
  AND segments.date >= '2024-01-01'
```

---

## 데이터 조회 패턴

### 패턴 1: 계정 정보 확인
```sql
SELECT
  customer.id,
  customer.descriptive_name,
  customer.currency_code,
  customer.time_zone
FROM customer
```

### 패턴 2: 캠페인 성과 조회 (최근 30일)
```sql
SELECT
  campaign.id,
  campaign.name,
  campaign.status,
  metrics.impressions,
  metrics.clicks,
  metrics.ctr,
  metrics.cost_micros,
  metrics.conversions
FROM campaign
WHERE segments.date DURING LAST_30_DAYS
  AND campaign.status = 'ENABLED'
ORDER BY metrics.cost_micros DESC
```

### 패턴 3: 키워드 성과 분석
```sql
SELECT
  campaign.name,
  ad_group.name,
  ad_group_criterion.keyword.text,
  ad_group_criterion.keyword.match_type,
  metrics.impressions,
  metrics.clicks,
  metrics.cost_micros,
  metrics.conversions
FROM ad_group_criterion
WHERE ad_group_criterion.type = 'KEYWORD'
  AND ad_group_criterion.status = 'ENABLED'
  AND segments.date DURING LAST_14_DAYS
ORDER BY metrics.conversions DESC
LIMIT 100
```

### 패턴 4: 날짜별 트렌드 (시계열 데이터)
```sql
SELECT
  segments.date,
  metrics.impressions,
  metrics.clicks,
  metrics.cost_micros,
  metrics.conversions
FROM campaign
WHERE campaign.id = 12345678
  AND segments.date DURING LAST_30_DAYS
ORDER BY segments.date DESC
```

### 패턴 5: 기기별 성과 비교
```sql
SELECT
  segments.device,
  metrics.impressions,
  metrics.clicks,
  metrics.ctr,
  metrics.conversions
FROM campaign
WHERE campaign.status = 'ENABLED'
  AND segments.date DURING LAST_7_DAYS
```

---

## Mutate API (상태 변경)

기존 조회(READ) API 외에도, 광고 개체의 상태를 변경하는 **Mutate API**를 사용합니다. 조회는 `GoogleAdsService`를 공통으로 사용하지만, 변경은 개체별 전용 Service를 사용합니다.

### 공통 패턴

상태 변경 시 `FieldMask`를 사용하여 변경할 필드를 명시합니다. 지정하지 않은 필드는 덮어쓰지 않습니다.

```python
from google.protobuf.field_mask_pb2 import FieldMask
```

resource_name 형식:
- Campaign: `customers/{customer_id}/campaigns/{campaign_id}`
- AdGroup: `customers/{customer_id}/adGroups/{adgroup_id}`
- AdGroupAd: `customers/{customer_id}/adGroupAds/{adgroup_id}~{ad_id}`

---

### CampaignService.mutate_campaigns()

**설명**: 캠페인의 상태를 변경합니다. `toggle-campaign.py`에서 사용합니다.

**변경 가능한 상태**: `ENABLED` ↔ `PAUSED` (REMOVED 캠페인은 변경 불가)

**Python 코드 예시**:
```python
from google.protobuf.field_mask_pb2 import FieldMask

campaign_service = client.get_service("CampaignService")

campaign_operation = client.get_type("CampaignOperation")
campaign = campaign_operation.update
campaign.resource_name = campaign_service.campaign_path(customer_id, campaign_id)
campaign.status = client.enums.CampaignStatusEnum["PAUSED"]

campaign_operation.update_mask.CopyFrom(FieldMask(paths=["status"]))

response = campaign_service.mutate_campaigns(
    customer_id=customer_id,
    operations=[campaign_operation]
)
```

**사전 조회**: 변경 전 현재 상태를 확인하여 불필요한 API 호출을 방지합니다.
```sql
SELECT
  campaign.id,
  campaign.name,
  campaign.status
FROM campaign
WHERE campaign.id = {campaign_id}
```

---

### AdGroupService.mutate_ad_groups()

**설명**: 광고 그룹의 상태를 변경합니다. `toggle-adgroup.py`에서 사용합니다.

**변경 가능한 상태**: `ENABLED` ↔ `PAUSED` (REMOVED 광고 그룹은 변경 불가)

**Python 코드 예시**:
```python
from google.protobuf.field_mask_pb2 import FieldMask

adgroup_service = client.get_service("AdGroupService")

adgroup_operation = client.get_type("AdGroupOperation")
adgroup = adgroup_operation.update
adgroup.resource_name = adgroup_service.ad_group_path(customer_id, adgroup_id)
adgroup.status = client.enums.AdGroupStatusEnum["PAUSED"]

adgroup_operation.update_mask.CopyFrom(FieldMask(paths=["status"]))

response = adgroup_service.mutate_ad_groups(
    customer_id=customer_id,
    operations=[adgroup_operation]
)
```

**사전 조회**: 변경 전 현재 상태를 확인합니다.
```sql
SELECT
  ad_group.id,
  ad_group.name,
  ad_group.status,
  campaign.id,
  campaign.name
FROM ad_group
WHERE ad_group.id = {adgroup_id}
```

---

### AdGroupAdService.mutate_ad_group_ads()

**설명**: 광고 소재(AdGroupAd)의 상태를 변경합니다. `toggle-ad.py`에서 사용합니다.

**변경 가능한 상태**: `ENABLED` ↔ `PAUSED` (REMOVED 광고는 변경 불가)

**resource_name 형식**: `customers/{customer_id}/adGroupAds/{adgroup_id}~{ad_id}` (adgroup_id와 ad_id를 `~`로 연결)

**Python 코드 예시**:
```python
from google.protobuf.field_mask_pb2 import FieldMask

ad_group_ad_service = client.get_service("AdGroupAdService")

ad_group_ad_operation = client.get_type("AdGroupAdOperation")
ad_group_ad = ad_group_ad_operation.update
ad_group_ad.resource_name = ad_group_ad_service.ad_group_ad_path(
    customer_id, adgroup_id, ad_id
)
ad_group_ad.status = client.enums.AdGroupAdStatusEnum["PAUSED"]

ad_group_ad_operation.update_mask.CopyFrom(FieldMask(paths=["status"]))

response = ad_group_ad_service.mutate_ad_group_ads(
    customer_id=customer_id,
    operations=[ad_group_ad_operation]
)
```

**사전 조회**: 변경 전 현재 상태를 확인합니다. 광고 조회 시 `adgroup_id`와 `ad_id`를 모두 사용합니다.
```sql
SELECT
  ad_group_ad.ad.id,
  ad_group_ad.ad.name,
  ad_group_ad.ad.type,
  ad_group_ad.status,
  ad_group.id,
  ad_group.name,
  campaign.id,
  campaign.name
FROM ad_group_ad
WHERE ad_group_ad.status != 'REMOVED'
  AND ad_group.id = {adgroup_id}
  AND ad_group_ad.ad.id = {ad_id}
```

---

## 비용 필드 주의사항

Google Ads API의 비용 관련 필드는 **마이크로 단위(micros)**로 저장됩니다.

- `metrics.cost_micros = 1,000,000` → 실제 비용: 1 USD (또는 계정 통화 단위)
- `ad_group.cpc_bid_micros = 500,000` → 실제 입찰가: 0.5 USD

**변환 공식**:
```
실제 금액 = micros 값 / 1,000,000
```

**Python 예시**:
```python
cost_micros = 1500000
actual_cost = cost_micros / 1_000_000  # 1.5 USD
```

---

## 참고 자료

### 공식 문서
- [Google Ads API 개요](https://developers.google.com/google-ads/api/docs/start)
- [API 구조 및 개념](https://developers.google.com/google-ads/api/docs/concepts/api-structure)
- [GAQL 쿼리 언어](https://developers.google.com/google-ads/api/docs/query/overview)
- [GAQL 문법 가이드](https://developers.google.com/google-ads/api/docs/query/grammar)
- [리소스 참조](https://developers.google.com/google-ads/api/reference/rpc/v18/overview)

### 유용한 도구
- [Google Ads Query Builder](https://developers.google.com/google-ads/api/fields/v18/overview_query_builder): GAQL 쿼리 작성 도구
- [Google Ads API Playground](https://developers.google.com/google-ads/api/docs/samples/playground): 쿼리 테스트 환경

### MCC 관련
- [Manager Account 개요](https://support.google.com/google-ads/answer/6139186)
- [customer_client 리소스](https://developers.google.com/google-ads/api/reference/rpc/v18/CustomerClient)

### 예제 코드
- [Python 예제](https://github.com/googleads/google-ads-python/tree/main/examples)
- [GAQL 예제](https://developers.google.com/google-ads/api/docs/samples)
