# 광고 성과 데이터 파이프라인 — 브랜치 가이드

> 5개 브랜치 모두 Railway에 배포되어 운영 중

---

## 브랜치 목록

| 브랜치 | 역할 | Railway 배포 | 스케줄 |
|--------|------|-------------|--------|
| `meta-v0.1.0` | Meta(Facebook) 광고 성과 수집 | O | 매일 08:00 KST (cron) |
| `google-v0.1.0` | Google Ads 광고 성과 수집 | O | 매일 08:00 KST (cron) |
| `tiktok-v0.1.0` | TikTok 광고 성과 수집 | O | 매일 08:00 KST (cron) |
| `adcost-auto` | 광고비 자동 동기화 (Supabase → MySQL) | O | 매일 09:00 KST (cron) |
| `ad-trigger` | 통합 트리거 API 서버 | O | 상시 배포 (API 서버) |

---

## 각 브랜치 상세

### meta-v0.1.0 — Meta 광고 성과 수집

- **역할**: Meta(Facebook) Marketing API에서 D-1(전일) 광고 성과 데이터를 가져와 Supabase에 저장
- **실행**: 매일 08:00 KST cron
- **데이터 흐름**: Meta API → `ad_performance.meta_daily_perform` (Supabase)
- **수집 항목**: ad_code, campaign_name, adset_name, impressions, clicks, spend, date
- **코드 위치**: `ad-performance/meta/scheduler/daily_sync.py`

### google-v0.1.0 — Google Ads 광고 성과 수집

- **역할**: Google Ads API에서 D-1(전일) 광고 성과 데이터를 가져와 Supabase에 저장
- **실행**: 매일 08:00 KST cron
- **데이터 흐름**: Google Ads API → `ad_performance.google_daily_perform` (Supabase)
- **수집 항목**: ad_code, campaign_name, ad_group_name, impressions, clicks, cost, date
- **코드 위치**: `ad-performance/google/scheduler/daily_sync.py`

### tiktok-v0.1.0 — TikTok 광고 성과 수집

- **역할**: TikTok Business API에서 D-1(전일) 광고 성과 데이터를 가져와 Supabase에 저장
- **실행**: 매일 08:00 KST cron
- **데이터 흐름**: TikTok API → `ad_performance.tiktok_daily_perform` (Supabase)
- **수집 항목**: ad_code, campaign_name, adgroup_name, impressions, clicks, spend, date
- **코드 위치**: `ad-performance/tiktok/scheduler/daily_sync.py`

### adcost-auto — 광고비 자동 동기화

- **역할**: Supabase의 광고 성과 데이터에서 광고비를 추출하여 MySQL ad_spending 테이블에 동기화
- **실행**: 매일 09:00 KST cron (08:00 플랫폼 수집 완료 후)
- **데이터 흐름**: Supabase 3테이블 → ad_code별 SUM(spend) → MySQL `url_code_setting.ad_title`로 매핑 → MySQL `ad_spending` INSERT
- **전략**: `DELETE FROM ad_spending WHERE user_id=85 AND spend_date=날짜` → INSERT (수동 입력 보호)
- **코드 위치**: `ad-performance/adcost/scheduler/daily_sync.py`

### ad-trigger — 통합 트리거 API 서버

- **역할**: funnelsolution 메인 백엔드에서 HTTP 호출로 각 플랫폼 동기화를 수동 트리거할 수 있는 FastAPI 서버
- **실행**: 상시 배포 (Railway 서비스로 항상 실행 중)
- **엔드포인트**:
  | 메서드 | 경로 | 기능 |
  |--------|------|------|
  | GET | /health | 헬스체크 |
  | POST | /trigger/google | Google 동기화 트리거 |
  | POST | /trigger/meta | Meta 동기화 트리거 |
  | POST | /trigger/tiktok | TikTok 동기화 트리거 |
  | POST | /trigger/adcost | 광고비 동기화 트리거 |
  | POST | /trigger/all | 전체 동기화 (google+meta+tiktok 병렬 → adcost 순차) |
- **인증**: `Authorization: Bearer {TRIGGER_SECRET}`
- **URL**: `https://ad-trigger.up.railway.app`
- **코드 위치**: `ad-performance/api/app.py`

---

## 데이터 흐름 전체 구조

```
[매일 08:00] google/meta/tiktok cron (3개 병렬)
  → 각 플랫폼 API에서 D-1 데이터 수집
  → Supabase ad_performance 스키마에 INSERT
      ↓
[매일 09:00] adcost-auto cron
  → Supabase에서 ad_code별 SUM(spend) 조회
  → MySQL ad_spending에 DELETE(user_id=85) → INSERT
      ↓
[수동 최신화] funnelsolution 피봇 페이지 "최신화" 버튼
  → /api/pivot/sync → ad-trigger /trigger/all 호출
  → google+meta+tiktok 병렬 → adcost 순차 실행
  → Supabase 캐시 갱신
```

---

## Supabase 테이블 구조 (ad_performance 스키마)

| 플랫폼 | 테이블 | 광고비 컬럼 | 광고그룹 컬럼 |
|--------|--------|----------|-------------|
| Meta | `meta_daily_perform` | `spend` | `adset_name` |
| Google | `google_daily_perform` | `cost` | `ad_group_name` |
| TikTok | `tiktok_daily_perform` | `spend` | `adgroup_name` |

**공통 컬럼**: `ad_code`, `campaign_name`, `impressions`, `clicks`, `date`

**매핑 키**: Supabase `ad_code` = MySQL `url_code_setting.ad_title`
