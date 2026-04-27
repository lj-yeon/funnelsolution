# 피봇 테이블 버그 수정 로그

> 작성일: 2026-04-17 (최종 업데이트: 2026-04-20)
> 대상 기간: 2026-04-16 ~ 2026-04-20

---

## 요약

| # | 이슈 | 심각도 | 상태 | 커밋 |
|---|------|--------|------|------|
| 1 | 운영상태 전일 검색 시 공란 표시 | HIGH | ✅ 수정 | aa2a319 |
| 2 | 운영상태 Supabase 오늘 데이터 없음 | HIGH | ✅ 수정 | 665d42c → revert → 원래 수정으로 충분 |
| 3 | 운영상태 벨류 필드 공란 표시 | HIGH | ✅ 수정 | cef55b5 |
| 4 | 운영상태 상위 그룹 집계 '-' 표시 | MEDIUM | ✅ 수정 | f8ca351 |
| 5 | 최신화 시 MySQL ad_spending 미이관 | CRITICAL | ✅ 수정 | 7df9601 |
| 6 | 최신화 adcost sync 즉시 실행 (플랫폼 sync 완료 전) | HIGH | ✅ 수정 | 9515981 |
| 7 | 최신화 30분 쿨다운 미구현 | MEDIUM | ✅ 수정 | f7520f1, 47c8483 |
| 8 | 고객 이동 시 이전 데이터 잔류 (설문 '춘천') | MEDIUM | ✅ 수정 | 362baa0 |
| 9 | REF CPC/CTR/CVR 항상 0 표시 | CRITICAL | ✅ 수정 | 5ec04af |
| 10 | REF 값 N배 뻥튀기 | CRITICAL | ✅ 수정 | a8fc19b, 7ffaac0 |
| 11 | REF Supabase 직접 조회 (캐시 미사용) | HIGH | ✅ 수정 | 7ffaac0 |
| 12 | Supabase 전용 행 누락 (메인 피봇 합계 < REF 합계) | CRITICAL | ✅ 수정 | 68a4b9b |
| 13 | 판단결과 첫 행 외 '테스트중' 표시 | HIGH | ✅ 수정 | 68a4b9b |
| 14 | 피봇 필터 dimension 필드 숫자 연산자 표시 | MEDIUM | ✅ 수정 | 3aaf9eb |
| 15 | 피봇 필터 날짜 필드 날짜피커 미제공 | LOW | ✅ 수정 | 4334742 |
| 16 | 최신화 소요시간 안내 문구 불일치 | LOW | ✅ 수정 | 78dbbb7 |
| 17 | REF에서 Supabase 전용 ad_code 미처리 (CTR '-' 표시) | CRITICAL | ✅ 수정 | a4f10e3 |
| 18 | 피봇 날짜 기준 불일치 (CONVERT_TZ KST vs DB리스트 UTC) | CRITICAL | ✅ 수정 | - |

---

## 상세 내역

### 1. 운영상태 전일 검색 시 공란 표시

**원인**: enrichedRows에서 rawRows 내 오늘 날짜 행을 필터링하여 운영상태 계산. 전일 검색 시 rawRows에 오늘 데이터가 없어서 todayImpressions 맵이 빈 상태.

**수정**: 백엔드(dataController.js)에서 오늘 Supabase 노출수를 `todayImpressionsMap`으로 응답에 포함. 프론트에서 이 맵을 사용하여 검색 기간과 무관하게 운영상태 계산.

**파일**: `dataController.js`, `PivotFilterBar.jsx`, `index.jsx`

---

### 2. 운영상태 Supabase 오늘 데이터 없음

**원인**: Supabase 캐시가 오늘 날짜를 포함하지 않는 경우, todayImpressionsMap이 비어서 운영상태가 '미확인'으로 표시.

**수정**: 665d42c에서 별도 보정을 시도했으나, revert 후 이슈 1의 수정(todayImpressionsMap 응답 포함)으로 충분함을 확인.

**파일**: `dataController.js`

---

### 3. 운영상태 벨류 필드 공란 표시

**원인**: `operation_status`는 dimension 타입 필드. 피봇 엔진의 `accumulateRow()`가 raw/ref 타입만 집계하므로, dimension 필드가 valueFields에 있으면 값이 undefined → '-' 표시.

**수정**: `usePivotEngine.js`에 `extractDimTextValues()` 헬퍼 추가. dimension 타입 valueField의 텍스트 값을 rows에서 추출하여 집계 결과에 주입.

**파일**: `usePivotEngine.js`, `pivotFieldRegistry.js`

---

### 4. 운영상태 상위 그룹 집계 '-' 표시

**원인**: `extractDimTextValues()`가 그룹 내 값이 혼합되면 null 반환 → 병원 단위에서 ON/OFF 혼합 시 '-' 표시.

**수정**: `operation_status` 필드에 `aggFn` 추가. ON이 하나라도 있으면 ON, 전부 OFF면 OFF, 전부 미확인이면 미확인.

**파일**: `pivotFieldRegistry.js`, `usePivotEngine.js`

---

### 5. 최신화 시 MySQL ad_spending 미이관

**원인**: `syncController.js`가 `trigger/all`만 호출 (Supabase 갱신). Supabase → MySQL ad_spending 이관 로직이 Node.js 백엔드에 없었음.

**수정**: `adSync/controllers/syncController.js` 신규 생성. `runAdcostSync(date)` 함수로 Supabase 3개 플랫폼 ad_code별 spend 합산 → MySQL ad_spending INSERT (user_id=85 자동동기화 행만 덮어씌움, 수동 입력 보호).

**파일**: `adSync/controllers/syncController.js` (신규), `adSync/routes.js`, `pivot/syncController.js`

---

### 6. 최신화 adcost sync 플랫폼 sync 완료 전 실행

**원인**: `runAdcostSync`가 `trigger/all` 호출 직후 즉시 실행되어, 플랫폼 sync(Supabase 갱신)가 완료되기 전에 구 데이터로 이관.

**수정**: `setTimeout(12분)` 딜레이 후 실행. 플랫폼 sync 완료 시간(10~15분) 대기 후 최신 Supabase 데이터로 이관.

**파일**: `pivot/syncController.js`

---

### 7. 최신화 30분 쿨다운 미구현

**원인**: 최신화 버튼이 서버 응답 후 즉시 재활성화. 다른 사용자도 동시 클릭 가능.

**수정**: 서버 메모리에 `lastSyncTime` 저장. 30분 이내 재요청 시 429 반환. 프론트는 localStorage로 쿨다운 상태 유지, 분 단위 카운트다운 표시.

**파일**: `pivot/syncController.js`, `PivotFilterBar.jsx`, `index.jsx`

---

### 8. 고객 이동 시 이전 데이터 잔류

**원인**: `/tm/customerDetail/:id` 페이지에서 customer_id 변경 시 `customer_data` 상태가 초기화되지 않아, API 응답 전까지 이전 고객의 데이터(예: 설문='춘천')가 표시.

**수정**: `fetchCustomerData()` 호출 전 `setCustomer_data({})` 추가.

**파일**: `tm/customerDetail/index.jsx`

---

### 9. REF CPC/CTR/CVR 항상 0 표시

**원인**: `refController.js`에서 Supabase 조회 시 `supMap.get(urlCode)` 사용. Supabase는 `ad_code`로 키잉되고 MySQL은 `url_code`(내부 랜딩코드)로 다른 값이라 항상 미스.

**수정**: MySQL 쿼리에 `ucs.ad_title` 추가, `supMap.get(adTitle)`로 변경. (`ad_code = ad_title` 관계)

**파일**: `refController.js`

---

### 10. REF 값 N배 뻥튀기

**원인**: REF 데이터가 url_code당 기간 합산 1개 값인데, rawRows의 모든 날짜 행에 동일 값이 머지됨. 피봇 엔진이 SUM → N×.

**수정 (2단계)**:
1. 백엔드: 계산된 지표(CPC 등) 대신 원시값(ad_spend, clicks, impressions, db_valid, db_total) 반환. REF 필드를 calculated 타입으로 변경하여 deriveFn 적용.
2. 프론트: REF 머지를 url_code당 첫 행만 적용 (`seenUrlCodes` Set 사용).

**파일**: `refController.js`, `pivotFieldRegistry.js`, `index.jsx`

---

### 11. REF Supabase 직접 조회 (캐시 미사용)

**원인**: `refController.js`가 `pool.query()`로 Supabase 직접 조회. 메인 피봇은 `getSupabaseRows()` 캐시 사용. 같은 데이터인데 다른 소스 → 불일치 가능성.

**수정**: REF도 `getSupabaseRows()` 캐시 사용으로 변경. 캐시 1회 조회(30일+오늘) 후 기간별 필터+합산.

**파일**: `refController.js`

---

### 12. Supabase 전용 행 누락 (메인 피봇 합계 < REF 합계)

**원인**: 메인 피봇은 customer_db 행이 있는 날짜만 Supabase 노출수/클릭수를 가져옴. DB 유입 없이 광고만 노출된 날의 impressions/clicks가 피봇에서 누락.

**수정**: `dataController.js`에 Supabase 전용 보충 로직 추가. supabaseMap에 있지만 mergedRows에 없는 ad_code+날짜 조합을 빈 행(db=0, ad_spend=0)으로 추가.

**파일**: `dataController.js`

---

### 13. 판단결과 첫 행 외 '테스트중' 표시

**원인**: REF 첫 행만 머지 후, 나머지 행의 `ref_last7d_db_cost_total`이 undefined → judgment_result 조건에서 '테스트중' 처리.

**수정**: `refData[row.url_code]`에서 원시값(ad_spend, db_total)을 직접 조회하여 db_cost_total 계산. 첫 행 머지 여부와 무관하게 모든 행에 정확한 판단결과 표시.

**파일**: `index.jsx`

---

### 14. 피봇 필터 dimension 필드 숫자 연산자 표시

**원인**: operation_status, judgment_result 등 dimension 타입이 valueFields에 있으면 '메트릭'으로 분류 → >=, >, <, <= 숫자 연산자 표시.

**수정**: `getField(field)?.type === 'dimension'` 체크 추가. dimension 필드는 항상 `=` / `≠` 연산자 + 값 드롭다운. 고정 옵션(ON/OFF, 이미OFF~증액) 보장.

**파일**: `PivotTable.jsx`

---

### 15. 피봇 필터 날짜 필드 날짜피커 미제공

**원인**: 날짜 관련 필드(base_date 등)의 필터 입력이 일반 텍스트 필드로 표시되어 사용성 저하.

**수정**: 날짜 필드 감지 시 날짜피커(date picker) 컴포넌트를 렌더링하도록 필터 UI 변경.

**파일**: `PivotTable.jsx`

---

### 16. 최신화 소요시간 안내 문구 불일치

**원인**: 최신화 버튼 클릭 시 안내 문구의 소요시간이 실제 소요시간(10~15분)과 다르게 표시.

**수정**: 안내 문구를 실제 소요시간에 맞게 '10~15분' 으로 수정.

**파일**: `PivotFilterBar.jsx`

---

## UI 개선사항 (동일 기간)

| # | 개선 | 커밋 |
|---|------|------|
| 1 | 피봇 필드/셀 툴팁: 설명 + 계산식 | f711022 |
| 2 | REF 필드 툴팁: 기간 설명 + 계산식 | fd08df8 |
| 3 | REF 셀 툴팁: 실제 원시값 계산식 | 3d2bd10 |
| 4 | REF 툴팁 기준 기간: 실제 날짜 표시 | a8fc19b |
| 5 | 행 레이블 풀네임 툴팁 (광고제목 등) | 6335af3 |
| 6 | 피봇 필터 날짜 필드 날짜피커 | 4334742 |
| 7 | 최신화 소요시간 안내 문구 수정 (10~15분) | 78dbbb7 |
| 8 | PIVOT_DATA_SOURCE.md 문서 업데이트 | bd62be5 |

---

## 아키텍처 변경 요약

### REF 시스템 리팩토링 (Before → After)

**Before:**
- 백엔드: Supabase 직접 조회 → CPC/DB단가 계산 → 계산된 값 반환
- 프론트: 모든 rawRows 행에 머지 → 피봇 엔진 SUM → N배 뻥튀기

**After:**
- 백엔드: Supabase 캐시 조회 → 원시값(ad_spend, clicks 등) 반환
- 프론트: 첫 행만 머지 → 피봇 엔진 SUM → 정확한 합계
- REF 필드 타입: ref → calculated (deriveFn 기반 비율 계산)

### 최신화 시스템 추가

**Before:**
- trigger/all → Supabase 갱신만
- MySQL ad_spending 이관 없음

**After:**
- trigger/all → Supabase 갱신
- 12분 대기 → runAdcostSync → Supabase → MySQL ad_spending 이관
- 30분 서버 쿨다운 (모든 사용자 공유)

### 데이터 보충 체계 (3단계)

1. **customer_db 기반 행** (기존): MySQL 메인 쿼리
2. **ad_spending 전용 행** (기존): ad_spending에만 있고 customer_db에 없는 조합
3. **Supabase 전용 행** (신규): Supabase에만 있고 위 1,2에 없는 조합

---

## 2026-04-20 추가 수정

### 17. REF에서 Supabase 전용 ad_code 미처리 (CTR '-' 표시)

**원인**: REF 데이터 생성이 `customer_db`의 mysqlRows 기반으로만 동작. Supabase에 노출수/클릭수가 있지만 해당 REF 기간 내 customer_db 행이 없는 ad_code는 REF 데이터가 생성되지 않음. 메인 피봇은 Supabase 보충 행이 추가되어 노출수가 보이지만, REF에 해당 url_code가 없어 CTR이 "-" 표시.

**수정**: `refController.js`에서 mysqlRows 처리 후, supMap에 있지만 처리되지 않은 ad_code를 `url_code_setting` 테이블에서 매핑하여 refMap에 추가. `db_valid=0, db_total=0`, Supabase 원시값(impressions, clicks) 포함.

**파일**: `refController.js`
**커밋**: a4f10e3

---

### 18. 피봇 날짜 기준 불일치 (CONVERT_TZ 제거)

**원인**: 피봇은 `DATE(CONVERT_TZ(c.date, '+00:00', '+09:00'))` (KST 변환), DB리스트는 `date: { gte, lte }` (UTC 기준). 동일 날짜 검색 시 피봇과 DB리스트의 건수가 달랐음 (예: DB리스트 16건 vs 피봇 14건).

**수정**: `dataController.js` 4곳 + `refController.js` 6곳에서 `CONVERT_TZ` 제거. `DATE(c.date)` 직접 사용으로 변경. DB리스트와 동일한 UTC 기준 날짜 필터링 적용.

**파일**: `dataController.js`, `refController.js`

---

## 검증 현황 (2026-04-20)

| 항목 | 검증 방법 | 결과 |
|------|---------|------|
| DB수량(유효/중복포함/중복) | MySQL customer_db 직접 쿼리 vs 피봇 | ✅ 일치 |
| 노출수/클릭수 | Supabase 직접 쿼리 vs 캐시 vs 피봇 | ✅ 일치 |
| REF [7일] CPC/CTR/CVR/DB단가 | 원시값 확인 + 비율 검증 | ✅ 수정 후 정상 |
| 예약수/내원수/상담동의수/결제금액/무효DB | MySQL tm 테이블 직접 쿼리 | ✅ 일치 |
| 광고비 (ad_spend) | MySQL ad_spending | ✅ 일치 |
| 매체비 (ad_spend_platform) | Supabase spend/cost (참고용, 계산식 미사용) | - |
