# Pages 폴더 구조 가이드

## 사이드 메뉴 기준 폴더 구조

### 1. 메인 리포트

- 경로: `/report`
- 폴더: `src/pages/mainReport/`
- 구조:

```
mainReport/
├── index.jsx                 # 메인 페이지 컴포넌트
├── components/              # 해당 페이지 전용 컴포넌트
│   ├── EventMetricSummary.jsx
│   ├── MediaPerformance.jsx
│   ├── SectionPerformance.jsx
│   ├── TotalRevenue.jsx
│   ├── FilterComponent.jsx
│   ├── HospitalFilter.jsx
│   ├── MediaFilter.jsx
│   ├── DateRangePicker.jsx
│   ├── CalendarDateFilter.jsx
│   └── PerformanceComparisonModal.jsx
└── hooks/                   # 페이지 전용 훅 (필요시)
```

### 2. DB 및 TM 현황

- 경로: `/branchlist`
- 폴더: `src/pages/branchList/`
- 구조:

```
branchList/
├── index.jsx                # 메인 페이지
└── components/
    ├── BranchDashboard.jsx
    ├── BranchListTable.jsx
    ├── DBTab.jsx
    ├── HospitalFilter.jsx
    ├── TMBranchDashboard.jsx
    ├── TMBranchListTable.jsx
    └── TMTab.jsx
```

### 3. DB리스트

- 경로: `/db`
- 폴더: `src/pages/dblist/` (customorDataPage 리네임)
- 구조:

```
dblist/
├── index.jsx                # CustomorDataPage.jsx
└── components/
    ├── AccordionComponent.jsx
    ├── DateRangePicker.jsx
    ├── DeleteButton.jsx
    ├── DuplicateModal.jsx
    ├── ExcelTemp.jsx
    ├── FilterComponent.jsx
    ├── StatCard.jsx
    └── TrashCanPage.jsx
```

### 4. 광고비관리 (서브메뉴)

- 상위 경로: `/ad-cost/`
- 폴더 구조:

```
advertisingExpenses/
├── index.jsx               # 메인 라우터 또는 공통 페이지
├── input/                  # 광고비입력 (/ad-cost/input)
│   ├── index.jsx          # ExpenseInput.jsx
│   └── components/
│       └── ExpenseHistory.jsx
├── monitor/                # 광고비 소진 현황 (/ad-cost/monitor)
│   ├── index.jsx          # AdExpenseStatus.jsx
│   └── components/
│       ├── AdExpenseStatusCohort.jsx
│       ├── AdExpenseStatusMonth.jsx
│       ├── AdExpenseStatusPrint.jsx
│       └── Wonho.jsx
└── shared/                 # 공통 컴포넌트
    ├── DateFilter.jsx
    └── AdvertisingExpenses.jsx
```

### 5. 성과 리포트

- 경로: `/performanceReport`
- 폴더: `src/pages/performanceReport/`
- 구조:

```
performanceReport/
├── index.jsx               # PerformanceReport.jsx
└── components/
    ├── DateFilter.jsx
    ├── ExcelDownloadButton.jsx
    ├── PerformanceTable.jsx
    ├── ReportFilters.jsx
    └── TotalFixBar.jsx
```

### 6. TM (서브메뉴)

- 상위 경로: `/tm/`
- 폴더 구조:

```
tm/
├── index.jsx               # TM 메인 라우터
├── tmmain/                 # 검색 및 분배 (/tm)
│   ├── index.jsx          # TmMain.jsx
│   └── components/
│       ├── DataInputModal.jsx
│       ├── DuplicateResultTable.jsx
│       ├── FilterInput.jsx
│       ├── TmAlertModal.jsx
│       ├── TmDataList.jsx
│       ├── TmExcel.jsx
│       └── TmFilter.jsx
├── workStatus/             # 담당자 업무 현황 (/tm/workstatus)
│   ├── index.jsx          # WorkStatus.jsx
│   └── components/
│       ├── Dropdown.jsx
│       ├── Filters.jsx
│       ├── Search.jsx
│       └── StatusCounts.jsx
├── tmCall/                 # 예약달력 (/tm/calendar)
│   ├── index.jsx          # Calendar.jsx
│   └── components/
│       ├── CustomerDetail.jsx
│       ├── TestForm.jsx
│       └── TimePicker.jsx
├── notice/                 # 공지 (/tm/notice)
│   ├── index.jsx          # NoticeBoard.jsx
│   └── components/
│       └── NoticeDetail.jsx
└── shared/                 # TM 전체 공통 컴포넌트
    └── (공통 컴포넌트들)
```

### 7. 코드 생성

- 경로: `/createCode`
- 폴더: `src/pages/code/`
- 구조:

```
code/
├── index.jsx               # CodePage.jsx
└── components/
    └── CodeGenerator.jsx
```

### 8. 관리자 페이지 (서브메뉴)

- 상위 경로: `/admin/`
- 폴더 구조:

```
admin/
├── index.jsx               # 관리자 메인 라우터
├── listsetting/            # 병원/이벤트/매체 리스트 (/admin/listsetting)
│   └── components/
│       ├── AlertBox.jsx
│       ├── CustomDropdown.jsx
│       ├── DeleteBox.jsx
│       └── TabComponent.jsx
├── blacklist/              # 블랙리스트 (/admin/blacklist)
│   ├── index.jsx          # Blacklist.jsx
│   └── components/
│       └── FileUpload.jsx
├── user/                   # 계정관리 (/admin/UserManagement)
│   ├── index.jsx          # UserManagement.jsx
│   └── components/
├── metrics/                # DB 개수 (/admin/metrics)
│   ├── index.jsx          # UrlCodeMetrics.jsx
│   └── components/
└── revenue/                # 매출 및 실비 설정 (/admin/revenue)
    ├── index.jsx          # RevenueAndCostSetting.jsx
    └── components/
        ├── CohortFilter.jsx
        ├── CohortSettings.jsx
        ├── DataInputModal.jsx
        ├── HospitalFilter.jsx
        ├── MonthFilter.jsx
        ├── MonthlySettings.jsx
        └── YearFilter.jsx
```

### 9. 휴지통

- 경로: `/trashCanData`
- 폴더: `src/pages/trashCan/`

## 기타 페이지

- `home/` - 홈페이지
- `login/` - 로그인 페이지
- `landing/` - 랜딩페이지 (Randing 리네임)
- `adcomponent/` - 광고 컴포넌트 관련

## 컴포넌트 배치 규칙

### 1. 페이지별 components 폴더

- 해당 페이지에서만 사용되는 컴포넌트
- 페이지 특화된 테이블, 모달, 폼 등
- 특정 도메인 로직이 강하게 결합된 컴포넌트

### 2. shared 폴더 (서브메뉴가 있는 경우)

- 같은 메뉴 그룹 내에서 재사용되는 컴포넌트
- 비슷한 데이터 구조를 다루는 컴포넌트

### 3. 전역 components 폴더 (src/components/)

- 3개 이상의 다른 페이지에서 사용하는 컴포넌트
- 범용적인 UI 컴포넌트 (재사용성 높음)
- 레이아웃 관련 컴포넌트

```
src/components/
├── common/                 # 범용 컴포넌트
│   ├── Table.jsx          # 범용 테이블
│   ├── Modal.jsx          # 범용 모달
│   ├── Button.jsx         # 범용 버튼
│   └── DatePicker.jsx     # 범용 날짜 선택기
├── layout/                # 레이아웃 컴포넌트
│   ├── Header.jsx
│   ├── SideMenu.jsx
│   └── Layout.jsx
└── ui/                    # UI 전용 컴포넌트
    ├── AlertModal.jsx
    ├── ConfirmModal.jsx
    ├── ConfirmSaveModal.jsx
    ├── NotFound.jsx
    ├── Spinner.jsx
    ├── TaxData.jsx
    └── TitleBox.jsx
```

## 폴더명 규칙

- camelCase 사용 (기존 프로젝트 컨벤션 유지)
- 메뉴명과 최대한 일치하도록 명명
- 서브메뉴가 있는 경우 하위 폴더로 구성
- index.jsx를 메인 컴포넌트로 사용

### 특이사항

- scss는 더이상 사용 안하기함 기존의 scss는 css 파일로 변경 및 구조 파악 후 클래스명 수정
