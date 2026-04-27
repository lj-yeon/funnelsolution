# TikTok Marketing API 전체 가이드

**Base URL**: `https://business-api.tiktok.com/open_api/v1.3`
**인증**: `Access-Token` 헤더 필수
**OpenAPI Spec**: [GitHub - yml_files](https://github.com/tiktok/tiktok-business-api-sdk/tree/main/yml_files)

---

## 목차

1. [Advertiser (광고주)](#1-advertiser-광고주)
2. [Campaign (캠페인)](#2-campaign-캠페인)
3. [Smart+ (스마트 캠페인)](#3-smart-스마트-캠페인)
4. [Report (리포트)](#4-report-리포트)
5. [DMP / Audience (오디언스)](#5-dmp--audience-오디언스)
6. [Pixel (픽셀/전환추적)](#6-pixel-픽셀전환추적)
7. [Catalog (상품 카탈로그)](#7-catalog-상품-카탈로그)
8. [Creative (크리에이티브)](#8-creative-크리에이티브)
9. [Business Center](#9-business-center)
10. [Tool (유틸리티)](#10-tool-유틸리티)
11. [App (앱)](#11-app-앱)
12. [기타](#12-기타)

---

## 1. Advertiser (광고주)

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/advertiser/info/` | GET | 광고주 정보 조회 |
| `/advertiser/update/` | POST | 광고주 정보 수정 |

### `/advertiser/info/` - 광고주 정보 조회

```
GET /advertiser/info/
```

**Parameters:**
| 파라미터 | 필수 | 설명 |
|----------|------|------|
| advertiser_ids | O | 광고주 ID 배열 (JSON) |
| fields | - | 조회할 필드 지정 |

---

## 2. Campaign (캠페인)

### 일반 캠페인

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/adgroup/quota/` | GET | 광고그룹 쿼터 조회 |

### GMV Max 캠페인

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/campaign/gmv_max/create/` | POST | GMV Max 캠페인 생성 |
| `/campaign/gmv_max/info/` | GET | GMV Max 캠페인 정보 |
| `/campaign/gmv_max/update/` | POST | GMV Max 캠페인 수정 |
| `/campaign/gmv_max/session/create/` | POST | 세션 생성 |
| `/campaign/gmv_max/session/delete/` | POST | 세션 삭제 |
| `/campaign/gmv_max/session/get/` | GET | 세션 조회 |
| `/campaign/gmv_max/session/list/` | GET | 세션 목록 |
| `/campaign/gmv_max/session/update/` | POST | 세션 수정 |

### GMV Max 유틸리티

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/gmv_max/bid/recommend/` | GET | 입찰가 추천 |
| `/gmv_max/custom_anchor/video/list/get/` | GET | 커스텀 앵커 비디오 목록 |
| `/gmv_max/exclusive_authorization/create/` | POST | 독점 권한 생성 |
| `/gmv_max/exclusive_authorization/get/` | GET | 독점 권한 조회 |
| `/gmv_max/identity/get/` | GET | ID 조회 |
| `/gmv_max/occupied_custom_shop/ads/list/` | GET | 점유 샵 광고 목록 |
| `/gmv_max/report/get/` | GET | GMV Max 리포트 |
| `/gmv_max/store/list/` | GET | 스토어 목록 |
| `/gmv_max/store/shop_ad_usage/check/` | GET | 샵 광고 사용 체크 |
| `/gmv_max/video/get/` | GET | 비디오 조회 |

---

## 3. Smart+ (스마트 캠페인)

### Campaign

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/smart_plus/campaign/create/` | POST | 캠페인 생성 |
| `/smart_plus/campaign/get/` | GET | 캠페인 조회 |
| `/smart_plus/campaign/status/update/` | POST | 상태 변경 |
| `/smart_plus/campaign/update/` | POST | 캠페인 수정 |

### Ad Group

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/smart_plus/adgroup/create/` | POST | 광고그룹 생성 |
| `/smart_plus/adgroup/get/` | GET | 광고그룹 조회 |
| `/smart_plus/adgroup/status/update/` | POST | 상태 변경 |
| `/smart_plus/adgroup/update/` | POST | 광고그룹 수정 |

### Ad

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/smart_plus/ad/appeal/` | POST | 광고 이의제기 |
| `/smart_plus/ad/create/` | POST | 광고 생성 |
| `/smart_plus/ad/get/` | GET | 광고 조회 |
| `/smart_plus/ad/material/status/update/` | POST | 소재 상태 변경 |
| `/smart_plus/ad/review/info/` | GET | 심사 정보 |
| `/smart_plus/ad/status/update/` | POST | 광고 상태 변경 |
| `/smart_plus/ad/update/` | POST | 광고 수정 |

### Report

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/smart_plus/material/report/breakdown/` | GET | 소재 리포트 (상세) |
| `/smart_plus/material/report/overview/` | GET | 소재 리포트 (요약) |
| `/smart_plus/material/review/info/` | GET | 소재 심사 정보 |

---

## 4. Report (리포트)

| 엔드포인트 | 메서드 | 설명 | 비고 |
|-----------|--------|------|------|
| `/report/integrated/get/` | GET | 동기 리포트 조회 | **주로 사용** |
| `/report/task/create/` | POST | 비동기 리포트 생성 | 대용량 |
| `/report/task/check/` | GET | 비동기 리포트 상태 확인 | |
| `/report/task/cancel/` | POST | 비동기 리포트 취소 | |

### `/report/integrated/get/` - 동기 리포트 (주요 API)

```
GET /report/integrated/get/
```

**Parameters:**
| 파라미터 | 필수 | 설명 |
|----------|------|------|
| advertiser_id | O | 광고 계정 ID |
| report_type | O | `BASIC`, `AUDIENCE`, `CATALOG`, `BC`, `PLAYABLE_MATERIAL`, `TT_SHOP` |
| data_level | O | `AUCTION_AD`, `AUCTION_ADGROUP`, `AUCTION_CAMPAIGN`, `AUCTION_ADVERTISER` |
| dimensions | O | 그룹핑 필드 (JSON 배열) |
| metrics | O | 수집 메트릭 (JSON 배열) |
| start_date | O | 시작일 (YYYY-MM-DD) |
| end_date | O | 종료일 (YYYY-MM-DD) |
| page | - | 페이지 번호 (기본: 1) |
| page_size | - | 페이지 크기 (최대: 1000) |
| filtering | - | 필터 조건 |
| order_field | - | 정렬 필드 |
| order_type | - | `ASC` / `DESC` |

**Dimensions:**
| 값 | 설명 |
|----|------|
| `stat_time_day` | 일별 집계 |
| `stat_time_hour` | 시간별 집계 (최대 1일) |
| `ad_id` | 광고 ID |
| `adgroup_id` | 광고그룹 ID |
| `campaign_id` | 캠페인 ID |

**Metrics:**
```json
[
  "impressions", "clicks", "ctr", "spend", "cpc", "cpm",
  "conversion", "conversion_rate", "cost_per_conversion",
  "video_play_actions", "video_watched_2s", "video_watched_6s",
  "video_views_p25", "video_views_p50", "video_views_p75", "video_views_p100",
  "follows", "likes", "comments", "shares",
  "reach", "frequency"
]
```

**Response:**
```json
{
  "code": 0,
  "data": {
    "list": [
      {
        "dimensions": { "ad_id": "123", "stat_time_day": "2025-01-17 00:00:00" },
        "metrics": { "impressions": "1000", "clicks": "50", "spend": "100.5" }
      }
    ],
    "page_info": { "page": 1, "total_page": 1, "total_number": 100 }
  }
}
```

---

## 5. DMP / Audience (오디언스)

### Custom Audience

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/dmp/custom_audience/apply/` | POST | 오디언스 적용 |
| `/dmp/custom_audience/apply/log/` | GET | 적용 로그 |
| `/dmp/custom_audience/create/` | POST | 오디언스 생성 |
| `/dmp/custom_audience/delete/` | POST | 오디언스 삭제 |
| `/dmp/custom_audience/file/upload/` | POST | 파일 업로드 |
| `/dmp/custom_audience/get/` | GET | 오디언스 상세 |
| `/dmp/custom_audience/list/` | GET | 오디언스 목록 |
| `/dmp/custom_audience/lookalike/create/` | POST | 유사 오디언스 생성 |
| `/dmp/custom_audience/lookalike/update/` | POST | 유사 오디언스 수정 |
| `/dmp/custom_audience/rule/create/` | POST | 규칙 기반 오디언스 생성 |
| `/dmp/custom_audience/share/` | POST | 오디언스 공유 |
| `/dmp/custom_audience/share/cancel/` | POST | 공유 취소 |
| `/dmp/custom_audience/share/log/` | GET | 공유 로그 |
| `/dmp/custom_audience/update/` | POST | 오디언스 수정 |

### Saved Audience

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/dmp/saved_audience/create/` | POST | 저장된 오디언스 생성 |
| `/dmp/saved_audience/delete/` | POST | 저장된 오디언스 삭제 |
| `/dmp/saved_audience/list/` | GET | 저장된 오디언스 목록 |

### Audience Insight

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/audience/insight/overlap/` | GET | 오디언스 중복 분석 |

---

## 6. Pixel (픽셀/전환추적)

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/pixel/create/` | POST | 픽셀 생성 |
| `/pixel/list/` | GET | 픽셀 목록 |
| `/pixel/update/` | POST | 픽셀 수정 |
| `/pixel/event/create/` | POST | 이벤트 생성 |
| `/pixel/event/delete/` | POST | 이벤트 삭제 |
| `/pixel/event/stats/` | GET | 이벤트 통계 |
| `/pixel/event/update/` | POST | 이벤트 수정 |

---

## 7. Catalog (상품 카탈로그)

### Catalog 관리

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/catalog/available/country/get/` | GET | 사용 가능 국가 |
| `/catalog/capitalize/` | POST | 대문자 변환 |
| `/catalog/create/` | POST | 카탈로그 생성 |
| `/catalog/delete/` | POST | 카탈로그 삭제 |
| `/catalog/get/` | GET | 카탈로그 조회 |
| `/catalog/lexicon/get/` | GET | 사전 조회 |
| `/catalog/location/currency/get/` | GET | 위치/통화 조회 |
| `/catalog/overview/` | GET | 카탈로그 개요 |
| `/catalog/update/` | POST | 카탈로그 수정 |

### Feed (피드)

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/catalog/feed/create/` | POST | 피드 생성 |
| `/catalog/feed/delete/` | POST | 피드 삭제 |
| `/catalog/feed/get/` | GET | 피드 조회 |
| `/catalog/feed/log/` | GET | 피드 로그 |
| `/catalog/feed/update/` | POST | 피드 수정 |

### Product (상품)

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/catalog/product/delete/` | POST | 상품 삭제 |
| `/catalog/product/file/` | POST | 상품 파일 업로드 |
| `/catalog/product/log/` | GET | 상품 로그 |

### Product Set (상품 세트)

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/catalog/set/delete/` | POST | 세트 삭제 |
| `/catalog/set/get/` | GET | 세트 조회 |
| `/catalog/set/product/get/` | GET | 세트 상품 조회 |
| `/catalog/set/update/` | POST | 세트 수정 |

### Video (비디오)

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/catalog/video/delete/` | POST | 비디오 삭제 |
| `/catalog/video/file/` | POST | 비디오 업로드 |
| `/catalog/video/get/` | GET | 비디오 조회 |

### Event Source

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/catalog/eventsource/bind/` | POST | 이벤트 소스 연결 |
| `/catalog/eventsource/bind/get/` | GET | 연결 정보 조회 |
| `/catalog/eventsource/unbind/` | POST | 연결 해제 |

---

## 8. Creative (크리에이티브)

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/creative/asset/delete/` | POST | 에셋 삭제 |
| `/creative/asset/share/` | POST | 에셋 공유 |
| `/creative/image/edit/` | POST | 이미지 편집 |
| `/creative/portfolio/create/` | POST | 포트폴리오 생성 |
| `/creative/portfolio/get/` | GET | 포트폴리오 조회 |
| `/creative/portfolio/list/` | GET | 포트폴리오 목록 |
| `/creative/shareable_link/create/` | POST | 공유 링크 생성 |
| `/creative/smart_text/generate/` | POST | AI 텍스트 생성 |

### Playable (플레이어블 광고)

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/playable/delete/` | POST | 플레이어블 삭제 |
| `/playable/get/` | GET | 플레이어블 조회 |
| `/playable/save/` | POST | 플레이어블 저장 |
| `/playable/upload/` | POST | 플레이어블 업로드 |
| `/playable/validate/` | POST | 플레이어블 검증 |

---

## 9. Business Center

### BC 관리

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/bc/create/` | POST | BC 생성 |
| `/bc/get/` | GET | BC 조회 |
| `/bc/image/upload/` | POST | 이미지 업로드 |
| `/bc/transfer/` | POST | BC 이전 |

### 멤버 관리

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/bc/member/assign/` | POST | 멤버 할당 |
| `/bc/member/delete/` | POST | 멤버 삭제 |
| `/bc/member/get/` | GET | 멤버 조회 |
| `/bc/member/invite/` | POST | 멤버 초대 |
| `/bc/member/update/` | POST | 멤버 수정 |

### 파트너 관리

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/bc/partner/add/` | POST | 파트너 추가 |
| `/bc/partner/asset/delete/` | POST | 파트너 에셋 삭제 |
| `/bc/partner/asset/get/` | GET | 파트너 에셋 조회 |
| `/bc/partner/delete/` | POST | 파트너 삭제 |
| `/bc/partner/get/` | GET | 파트너 조회 |

### Asset 관리

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/bc/asset/admin/delete/` | POST | 에셋 관리자 삭제 |
| `/bc/asset/admin/get/` | GET | 에셋 관리자 조회 |
| `/bc/asset/assign/` | POST | 에셋 할당 |
| `/bc/asset/get/` | GET | 에셋 조회 |
| `/bc/asset/member/get/` | GET | 에셋 멤버 조회 |
| `/bc/asset/partner/get/` | GET | 에셋 파트너 조회 |
| `/bc/asset/unassign/` | POST | 에셋 할당 해제 |

### Asset Group

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/bc/asset/group/create/` | POST | 그룹 생성 |
| `/bc/asset/group/delete/` | POST | 그룹 삭제 |
| `/bc/asset/group/get/` | GET | 그룹 조회 |
| `/bc/asset/group/list/` | GET | 그룹 목록 |
| `/bc/asset/group/update/` | POST | 그룹 수정 |

### Billing (결제)

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/bc/account/transaction/get/` | GET | 계정 거래 내역 |
| `/bc/balance/get/` | GET | 잔액 조회 |
| `/bc/billing/group/create/` | POST | 결제 그룹 생성 |
| `/bc/billing/group/get/` | GET | 결제 그룹 조회 |
| `/bc/billing/group/update/` | POST | 결제 그룹 수정 |
| `/bc/invoice/unpaid/get/` | GET | 미결제 인보이스 |
| `/bc/transaction/get/` | GET | 거래 내역 |

### Pixel 연동

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/bc/pixel/link/get/` | GET | 픽셀 연결 조회 |
| `/bc/pixel/link/update/` | POST | 픽셀 연결 수정 |
| `/bc/pixel/transfer/` | POST | 픽셀 이전 |

---

## 10. Tool (유틸리티)

### 타겟팅

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/tool/targeting/info/` | GET | 타겟팅 정보 |
| `/tool/targeting/list/` | GET | 타겟팅 목록 |
| `/tool/targeting/search/` | GET | 타겟팅 검색 |
| `/tool/action/category/` | GET | 액션 카테고리 |
| `/tool/carrier/` | GET | 통신사 목록 |
| `/tool/os/version/` | GET | OS 버전 목록 |
| `/tool/phone/region/code/` | GET | 지역 코드 |
| `/tool/timezone/` | GET | 타임존 목록 |

### 키워드/해시태그

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/tool/hashtag/get/` | GET | 해시태그 조회 |
| `/tool/hashtag/recommend/` | GET | 해시태그 추천 |
| `/tool/interest/keyword/get/` | GET | 관심 키워드 조회 |
| `/tool/contextual/tag/get/` | GET | 컨텍스트 태그 조회 |
| `/tool/contextual/tag/info/` | GET | 컨텍스트 태그 정보 |

### 기타

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/tool/bid/recommend/` | GET | 입찰가 추천 |
| `/tool/brand_safety/partner/authorize/status/` | GET | 브랜드 안전 상태 |
| `/tool/open/url/` | GET | URL 열기 |
| `/tool/url/validate/` | GET | URL 검증 |
| `/tool/vbo/status/` | GET | VBO 상태 |

---

## 11. App (앱)

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/app/create/` | POST | 앱 생성 |
| `/app/info/` | GET | 앱 정보 |
| `/app/list/` | GET | 앱 목록 |
| `/app/optimization/event/` | GET | 최적화 이벤트 |
| `/app/optimization/event/retargeting/` | GET | 리타겟팅 이벤트 |
| `/app/update/` | POST | 앱 수정 |

---

## 12. 기타

### Blocked Word (차단 단어)

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/blockedword/check/` | GET | 차단 단어 확인 |
| `/blockedword/create/` | POST | 차단 단어 생성 |
| `/blockedword/delete/` | POST | 차단 단어 삭제 |
| `/blockedword/list/` | GET | 차단 단어 목록 |
| `/blockedword/task/check/` | GET | 작업 확인 |
| `/blockedword/task/create/` | POST | 작업 생성 |
| `/blockedword/update/` | POST | 차단 단어 수정 |

### Comment (댓글)

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/comment/delete/` | POST | 댓글 삭제 |
| `/comment/list/` | GET | 댓글 목록 |
| `/comment/post/` | POST | 댓글 작성 |
| `/comment/reference/` | GET | 댓글 참조 |
| `/comment/status/update/` | POST | 댓글 상태 변경 |
| `/comment/task/check/` | GET | 작업 확인 |
| `/comment/task/create/` | POST | 작업 생성 |

### Offline Event (오프라인 이벤트)

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/offline/create/` | POST | 오프라인 이벤트 생성 |
| `/offline/delete/` | POST | 오프라인 이벤트 삭제 |
| `/offline/get/` | GET | 오프라인 이벤트 조회 |
| `/offline/update/` | POST | 오프라인 이벤트 수정 |

### Optimizer Rule (최적화 규칙)

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/optimizer/rule/batch/bind/` | POST | 규칙 일괄 연결 |
| `/optimizer/rule/create/` | POST | 규칙 생성 |
| `/optimizer/rule/get/` | GET | 규칙 조회 |
| `/optimizer/rule/list/` | GET | 규칙 목록 |
| `/optimizer/rule/result/get/` | GET | 규칙 결과 |
| `/optimizer/rule/result/list/` | GET | 결과 목록 |
| `/optimizer/rule/update/` | POST | 규칙 수정 |

### Pangle (팬글)

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/pangle/audience/package/get/` | GET | 오디언스 패키지 |
| `/pangle/block/list/get/` | GET | 차단 목록 |
| `/pangle/block/list/update/` | POST | 차단 목록 수정 |

### Discovery (디스커버리)

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/discovery/detail/` | GET | 상세 조회 |
| `/discovery/trending/list/` | GET | 트렌딩 목록 |

### Term (약관)

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/term/check/` | GET | 약관 확인 |
| `/term/confirm/` | POST | 약관 동의 |
| `/term/get/` | GET | 약관 조회 |

### Search (검색)

| 엔드포인트 | 메서드 | 설명 |
|-----------|--------|------|
| `/search/region/` | GET | 지역 검색 |

---

## 에러 코드

| 코드 | 설명 | 처리 |
|------|------|------|
| 0 | 성공 | - |
| 40001 | 파라미터 오류 | 파라미터 확인 |
| 40002 | 파라미터 값 오류 | 값 범위 확인 |
| 40100 | Rate Limit | 재시도 (3초 대기) |
| 50000 | 서버 오류 | 재시도 |

---

## 참고 링크

- [공식 문서](https://business-api.tiktok.com/portal/docs)
- [OpenAPI Spec (GitHub)](https://github.com/tiktok/tiktok-business-api-sdk/tree/main/yml_files)
- [Return Codes](https://ads.tiktok.com/marketing_api/docs?id=1737172488964097)
