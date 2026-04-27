# 피봇 데이터 출처 및 업데이트 메커니즘

> 마지막 업데이트: 2026-04-16

---

## 1. 전체 필드 목록

### 차원 필드 (14개)

| 라벨 | 필드키 | 출처 | 테이블.컬럼 | 캐싱 | 업데이트 시점 |
|------|--------|------|------------|------|-------------|
| 날짜 | `date` | 퍼널솔루션 | `customer_db.date` (UTC→KST 변환) | 없음 | 실시간 |
| 병원명 | `hospital_name` | 퍼널솔루션 | `hospital_name.public_name` (없으면 `.name`) | 없음 | 실시간 |
| 광고플랫폼 | `platform` | 퍼널솔루션 | `advertising_company.name` (ac.name AS account_name → platform 필드에 사용) | 없음 | 실시간 |
| 캠페인명 | `campaign_name` | 매체별 API | `campaign_name` + fallback: `ad_code_mapping.json` | JSON 캐시 | cron 08:00 / 최신화 |
| 광고그룹명 | `ad_group_name` | 매체별 API | Meta: `adset_name`, Google: `ad_group_name`, TikTok: `adgroup_name` | JSON 캐시 | cron 08:00 / 최신화 |
| 광고제목 | `ad_title` | 퍼널솔루션 | `url_code_setting.ad_title` (= 매체별 API `ad_code`) | 없음 | 실시간 |
| 이벤트명 | `event_name` | 퍼널솔루션 | `event_name.name` | 없음 | 실시간 |
| URL코드 | `url_code` | 퍼널솔루션 | `url_code_setting.url_code` (내부 랜딩코드) | 없음 | 실시간 |
| 마케터 | `marketer` | 퍼널솔루션 | `url_code_setting.marketer` | 없음 | 실시간 |
| 제작자 | `creator` | 퍼널솔루션 | `url_code_setting.creator` | 없음 | 실시간 |
| 소재유형 | `content_type` | 퍼널솔루션 | `url_code_setting.content_type` | 없음 | 실시간 |
| 계정명 | `account_name` | 매체별 API | Supabase `account_name` (E계정, D계정 등 API 호출 계정명) | JSON 캐시 | cron 08:00 / 최신화 |
| 지역 | `region` | 퍼널솔루션 | `url_code_setting.region` | 없음 | 실시간 |
| 운영상태 | `operation_status` | 백엔드+프론트엔드 | 백엔드가 제공한 `todayImpressionsMap` 기준: 오늘 노출수 >= 1 → ON / 0 → OFF / ad_title 없음 → 미확인. 상위 그룹 집계: 하나라도 ON이면 ON | 없음 | 매 조회 시 |

### 원천 지표 (14개)

| 라벨 | 필드키 | 출처 | 집계 방식 | 캐싱 | 업데이트 시점 |
|------|--------|------|----------|------|-------------|
| 노출수 | `impressions` | 매체별 API | `SUM(impressions)` | JSON 캐시 | cron 08:00 / 최신화 |
| 클릭수 | `clicks` | 매체별 API | `SUM(clicks)` | JSON 캐시 | cron 08:00 / 최신화 |
| 매체비(플랫폼) | `ad_spend_platform` | 매체별 API | Meta/TikTok: `SUM(spend)`, Google: `SUM(cost)` | JSON 캐시 | cron 08:00 / 최신화 |
| 광고비 | `ad_spend` | 퍼널솔루션 | `SUM(ad_spend) GROUP BY url_code_setting_id` (기간 합계) | 없음 | cron 09:00 / 최신화 / 수동입력 |
| DB수량(유효) | `db_valid` | 퍼널솔루션 | `COUNT(data_status = 1)` | 없음 | 실시간 |
| DB수량(중복포함) | `db_total` | 퍼널솔루션 | `COUNT(data_status IN (0,1))` | 없음 | 실시간 |
| 중복수량 | `db_duplicate` | 퍼널솔루션 | `COUNT(data_status = 0)` | 없음 | 실시간 |
| 예약수 | `reservation` | 퍼널솔루션 | `COUNT(call_history IN ('예약','재예약'))` | 없음 | 실시간 |
| 내원수 | `visit` | 퍼널솔루션 | `COUNT(visit_status IN ('결제','상담'))` | 없음 | 실시간 |
| 상담동의수 | `consultation` | 퍼널솔루션 | `COUNT(visit_status = '결제')` | 없음 | 실시간 |
| 결제금액 | `payment_amount` | 퍼널솔루션 | `SUM(total_payment WHERE visit_status='결제')` | 없음 | 실시간 |
| 무효DB수량 | `db_invalid` | 퍼널솔루션 | `COUNT(call_history = '무효디비')` | 없음 | 실시간 |
| 약속이행_내원 | `promise_visit` | 퍼널솔루션 | `COUNT(예약+재예약 AND 예약일<NOW() AND 결제/상담)` | 없음 | 실시간 |
| 약속이행_예약 | `promise_reservation` | 퍼널솔루션 | `COUNT(예약+재예약 AND 예약일<NOW())` | 없음 | 실시간 |

> `promise_visit`, `promise_reservation`은 hidden — 약속이행률 계산 전용

### 계산 지표 (15개)

| 라벨 | 필드키 | 공식 | 분자 출처 | 분모 출처 |
|------|--------|------|----------|----------|
| CPC | `cpc` | 광고비 / 클릭수 | 퍼널솔루션 | 매체별 API |
| CTR | `ctr` | 클릭수 / 노출수 * 100 | 매체별 API | 매체별 API |
| CVR | `cvr` | DB수량(중복) / 클릭수 * 100 | 퍼널솔루션 | 매체별 API |
| DB단가(유효) | `db_cost_valid` | 광고비 / DB수량(유효) | 퍼널솔루션 | 퍼널솔루션 |
| DB단가(중복포함) | `db_cost_total` | 광고비 / DB수량(중복) | 퍼널솔루션 | 퍼널솔루션 |
| 예약률 | `reservation_rate` | 예약수 / DB수량(유효) * 100 | 퍼널솔루션 | 퍼널솔루션 |
| 약속이행률 | `promise_rate` | 약속이행_내원 / 약속이행_예약 * 100 | 퍼널솔루션 | 퍼널솔루션 |
| DB당 내원율 | `visit_rate` | 내원수 / DB수량(유효) * 100 | 퍼널솔루션 | 퍼널솔루션 |
| DB당 결제율 | `payment_rate` | 상담동의수 / DB수량(유효) * 100 | 퍼널솔루션 | 퍼널솔루션 |
| 상담동의율 | `consultation_rate` | 상담동의수 / 내원수 * 100 | 퍼널솔루션 | 퍼널솔루션 |
| ROAS | `roas` | 결제금액 / 광고비 * 100 | 퍼널솔루션 | 퍼널솔루션 |
| 예약당 단가 | `cost_per_reservation` | 광고비 / 예약수 | 퍼널솔루션 | 퍼널솔루션 |
| 내원당 단가 | `cost_per_visit` | 광고비 / 내원수 | 퍼널솔루션 | 퍼널솔루션 |
| 무효비율 | `invalid_rate` | 무효DB수량 / DB수량(유효) * 100 | 퍼널솔루션 | 퍼널솔루션 |
| 중복비율 | `duplicate_rate` | 중복수량 / DB수량(중복) * 100 | 퍼널솔루션 | 퍼널솔루션 |

> 분모 = 0이면 `-` 표시. 합계행: raw 지표 SUM 후 공식 1회 적용

### REF 필드 (35개)

7구간 x 5지표. 필드키 형식: `ref_{구간}_{지표}`

| | CPC | CTR | DB단가(유효) | DB단가(중복포함) | CVR |
|------|-----|-----|------------|--------------|-----|
| **금일** | `ref_today_cpc` | `ref_today_ctr` | `ref_today_db_cost_valid` | `ref_today_db_cost_total` | `ref_today_cvr` |
| **전일** | `ref_yesterday_cpc` | `ref_yesterday_ctr` | `ref_yesterday_db_cost_valid` | `ref_yesterday_db_cost_total` | `ref_yesterday_cvr` |
| **3일** | `ref_last3d_cpc` | `ref_last3d_ctr` | `ref_last3d_db_cost_valid` | `ref_last3d_db_cost_total` | `ref_last3d_cvr` |
| **7일** | `ref_last7d_cpc` | `ref_last7d_ctr` | `ref_last7d_db_cost_valid` | `ref_last7d_db_cost_total` | `ref_last7d_cvr` |
| **14일** | `ref_last14d_cpc` | `ref_last14d_ctr` | `ref_last14d_db_cost_valid` | `ref_last14d_db_cost_total` | `ref_last14d_cvr` |
| **30일** | `ref_last30d_cpc` | `ref_last30d_ctr` | `ref_last30d_db_cost_valid` | `ref_last30d_db_cost_total` | `ref_last30d_cvr` |
| **전체** | `ref_all_cpc` | `ref_all_ctr` | `ref_all_db_cost_valid` | `ref_all_db_cost_total` | `ref_all_cvr` |

> 출처: `/api/pivot/ref` API (url_code 단위). 매 검색 시 프론트에서 호출 → rawRows에 머지

---

## 2. 데이터 출처별 상세

### 퍼널솔루션 메인 쿼리 (실시간)

```sql
FROM customer_db c
LEFT JOIN url_code_setting ucs ON c.url_code_setting_id = ucs.id
LEFT JOIN hospital_name hn    ON ucs.hospital_name_id = hn.id
LEFT JOIN advertising_company ac ON ucs.advertising_company_id = ac.id
LEFT JOIN event_name en       ON CAST(ucs.event_name_id AS UNSIGNED) = en.id
LEFT JOIN tm t                ON t.customer_id = c.id
WHERE c.data_status IN (0, 1)
GROUP BY DATE(CONVERT_TZ(c.date, '+00:00', '+09:00')), ucs.id, hn.id, ac.id, en.id
```

- `customer_db : tm = 1:1` (검증 완료)
- 캐싱 없음 — 매 요청마다 직접 조회

### 퍼널솔루션 ad_spending (실시간 조회 / cron+최신화 갱신)

```sql
SELECT url_code_setting_id, DATE(spend_date) AS spend_date, SUM(ad_spend) AS ad_spend
FROM ad_spending
WHERE spend_date BETWEEN ? AND ?
GROUP BY url_code_setting_id, DATE(spend_date)
```

- 매핑: `ad_spending.url_code_setting_id` = `url_code_setting.id`
- 날짜별 합계 방식 — composite key `url_code_setting_id_YYYY-MM-DD`로 매핑. customer_db 행이 없는 UCS+날짜 조합도 별도 행으로 보충하여 광고비 누락 방지
- `user_id=85`: 자동 동기화 행 / 그 외: 수동 입력 (보호됨)

### 매체별 API 3테이블 (JSON 캐시)

| 플랫폼 | 테이블 | 광고비 컬럼 | 광고그룹 컬럼 |
|--------|--------|----------|-------------|
| Meta | `ad_performance.meta_daily_perform` | `spend` | `adset_name` |
| Google | `ad_performance.google_daily_perform` | `cost` | `ad_group_name` |
| TikTok | `ad_performance.tiktok_daily_perform` | `spend` | `adgroup_name` |

- 매핑: 매체별 API `ad_code` = 퍼널솔루션 `url_code_setting.ad_title`
- 캐시: `cache/supabase/YYYY-MM-DD.json` (날짜별)

---

## 3. 캐싱 메커니즘

### 날짜별 JSON 캐시 (`cache/supabase/YYYY-MM-DD.json`)

| 상황 | 동작 |
|------|------|
| 파일 없음 | 매체별 API 조회 → 파일 생성 |
| 3일 이상 지난 날짜 | 파일에서 읽기 (변동 없음) |
| 최근 2일 + 오늘 갱신됨 | 파일에서 읽기 |
| 최근 2일 + 오늘 갱신 안 됨 | stale → 삭제 → 매체별 API 재조회 |
| 최신화 실행 | 해당 날짜 -2일 ~ 당일 강제 재fetch |

### 매핑 캐시 (`cache/supabase/ad_code_mapping.json`)

| 상황 | 동작 |
|------|------|
| 매체별 API fetch 발생 | fetch 결과에서 매핑 추출 → 기존 파일에 머지 |
| 최신화 실행 | 동일하게 머지 |
| 이후 호출 | 파일에서 읽기 (별도 쿼리 없음) |

> 머지 전략: 기존 매핑 보존 + 새 매핑 덮어씌움

---

## 4. 데이터 갱신 흐름

### cron (매일 자동)

```
08:00  google/meta/tiktok daily_sync.py
       → 각 플랫폼 API에서 D-1 데이터 수집

09:00  adcost daily_sync.py
       → 매체별 API에서 D-1 SUM(spend)
       → 퍼널솔루션 ad_spending DELETE(user_id=85, D-1) → INSERT

유저 첫 조회 시
       → 최근 2일 캐시 stale 확인 → 재fetch → 캐시 + 매핑 갱신
```

### 최신화 버튼 (수동)

```
유저 클릭 → POST /api/pivot/sync (항상 오늘 KST 날짜)
  → syncController
      1. 오늘/어제/그제 Supabase 캐시 파일 삭제
      2. ad-trigger POST /trigger/all { date } → 즉시 응답 반환
         → 프론트에 "동기화 시작됐습니다" 알림
      3. setTimeout(12분) 후 runAdcostSync(date) 실행 (fire-and-forget)

  ↓ t=0 ~ 12분 (백그라운드)
  ad-trigger BackgroundTasks
      [병렬] Google + Meta + TikTok → 각 플랫폼 API → Supabase UPSERT

  ↓ t=12분 (서버 내부)
  runAdcostSync(date) [Node.js, back-end/src/modules/adSync/controllers/syncController.js]
      1. Supabase 3개 플랫폼 ad_code별 spend 합산 조회
      2. MySQL url_code_setting 매핑 (ad_code = ad_title)
      3. DELETE FROM ad_spending WHERE user_id=85 AND spend_date=date
      4. INSERT 매핑 성공 행 (user_id=85)
      5. INSERT 미매핑 행 → ad_sync_unmapped

  ↓ t=12~15분 후 유저가 다시 검색 시
      캐시 파일 없음 → Supabase 재조회 → 최신 노출수/클릭수 표시
      ad_spending 갱신 완료 → 최신 광고비 표시
```

※ 주의사항:
- 페이지 이탈해도 무관 (setTimeout은 서버 프로세스에서 실행)
- 서버 재시작 시 타이머 소멸 → 최신화 재실행 필요
- 백그라운드 실패 시 프론트에 별도 알림 없음
- ad_spending은 user_id=85(자동 동기화) 행만 덮어씌움. 수동 입력 행(user_id≠85) 보호됨
- 다음날 크론(09:00)이 동일 날짜 user_id=85 행을 DELETE → INSERT (정상 덮어씌우기)

---

## 5. 운영상태 계산 방식

### 백엔드 todayImpressionsMap 생성 (`dataController.js`)

- 검색 범위에 오늘 날짜가 포함된 경우: 이미 가져온 `supabaseRows`에서 오늘 날짜 필터링
- 포함되지 않은 경우: `getSupabaseRows(pool, todayKST, todayKST)` 별도 호출
- 집계: `{ [ad_code]: SUM(impressions) }` (오늘 날짜 기준)
- API 응답에 `todayImpressionsMap` 포함하여 프론트엔드로 전달

### 프론트엔드 계산 (`index.jsx` `enrichedRows`)

```javascript
operation_status = row.ad_title
  ? (todayImpressionsMap[row.ad_title] >= 1 ? 'ON' : 'OFF')
  : '미확인'
```

### 상위 그룹 집계 (`pivotFieldRegistry.js` `aggFn`)

dimension 필드를 벨류 지표로 사용 시 `usePivotEngine`이 `extractDimTextValues()`로 텍스트 값 추출:
- 그룹 내 모든 값이 동일 → 해당 값 표시
- 혼합 → `aggFn` 적용 (operation_status의 경우: ON 우선 > OFF > 미확인)

| 그룹 내 구성 | 표시 |
|-------------|------|
| 하나라도 ON | ON |
| 전부 OFF | OFF |
| 전부 미확인 | 미확인 |
| ON/OFF 혼합 | ON |

---

## 6. adcost 동기화 상세 (`runAdcostSync`)

**파일**: `back-end/src/modules/adSync/controllers/syncController.js`

### 엔드포인트

| Method | Path | 설명 |
|--------|------|------|
| POST | `/api/ad-sync/run` | 수동 즉시 실행 (role 1, 2) |

### 동작 흐름

```
Supabase 3개 플랫폼 → ad_code별 SUM(spend) 합산
  ↓
MySQL url_code_setting 매핑 (ad_code = ad_title)
  ├─ 매핑 성공 → ad_spending INSERT (user_id=85)
  └─ 매핑 실패 → ad_sync_unmapped INSERT (platform='mixed')
```

### 덮어씌우기 전략

```sql
-- 자동 동기화 행만 삭제 (수동 입력 보호)
DELETE FROM ad_spending WHERE user_id = 85 AND spend_date = {date}
DELETE FROM ad_sync_unmapped WHERE date = {date}

-- 신규 INSERT
INSERT INTO ad_spending (user_id=85, url_code_setting_id, ad_spend, spend_date, ...)
```

### 크론 vs 최신화 비교

| 항목 | 크론 (adcost-auto, 09:00) | 최신화 (runAdcostSync) |
|------|--------------------------|----------------------|
| 실행 방식 | Python `daily_sync.py` | Node.js |
| 대상 날짜 | 어제 (get_yesterday_kst) | 오늘 KST |
| DELETE 조건 | user_id=85 AND spend_date=date | 동일 |
| INSERT 방식 | 플랫폼별 개별 행 | 전 플랫폼 합산 1행 |
| 피봇 합산 결과 | 동일 (SUM 집계) | 동일 |
| 다음날 크론 덮어씌우기 | ✅ 정상 (동일 DELETE 조건) | ✅ 정상 |
