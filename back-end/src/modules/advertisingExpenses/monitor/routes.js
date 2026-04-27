// 광고비 모니터링 모듈 라우터
// 광고비 소진 현황, 병원별 현황, 기수별 분석 등 모니터링 기능 제공

const express = require("express");
// 직접 함수 호출 방식으로 컨트롤러 import
const { 
  getAdExpensesHistoryController, 
  getHospitalFinanceDataController, 
  getWeeklyAdSpendingController 
} = require("./controllers/reportController");
const {
  cohortAdSpend,
  cohortAdSpendByCohort,
  getCohortsByHospital
} = require("./controllers/cohortController");
const router = express.Router();

// ========================================================================================
// 광고비 모니터링 및 리포트 관련 라우트
// ========================================================================================

// 광고비 지출 히스토리 조회 (검색, 필터링, 페이징 지원)
router.get("/list-adexpense", getAdExpensesHistoryController);

// 병원별 재정 데이터와 광고비 결합 현황 조회
router.get("/hospital-finances", getHospitalFinanceDataController);

// 월별 주차별 광고비 소진 현황 조회
router.get("/weekly-spending", getWeeklyAdSpendingController);

// ========================================================================================
// 기수별 광고비 분석 관련 라우트
// ========================================================================================

// 월별 기수별 광고비 소진 현황 조회 (병원별 최신 기수만)
router.get("/cohort-ads", cohortAdSpend);

// 특정 병원의 특정 기수 상세 정보 조회
router.get("/cohort-ads/cohort", cohortAdSpendByCohort);

// 특정 병원의 모든 기수 목록 조회 (드롭다운용)
router.get("/cohort-ads/by-hospital", getCohortsByHospital);

module.exports = router;