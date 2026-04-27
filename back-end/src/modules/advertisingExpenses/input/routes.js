// 광고비 입력 모듈 라우터
// 광고비 데이터의 입력, 수정, 삭제 관련 API 엔드포인트 관리

const express = require("express");
const { getExpenses, getAdSpendingHistory, getMinMaxDates, getHospitals, getAdvertisingCompanies } = require("./controllers/readController");
const { createExpense, uploadAdSpends } = require("./controllers/createController");
const {
  updateExpense,
  deleteExpenses,
} = require("./controllers/updateController");
const authMiddleware = require("../../../middleware/authMiddleware");
const router = express.Router();

// ========================================================================================
// 광고비 입력 관련 라우트
// ========================================================================================

// 광고비 입력 가능한 항목 목록 조회 (페이징, 검색 지원)
router.get("/list", getExpenses);

// 광고비 히스토리 조회 (모든 ad_spending 기록)
router.get("/history", getAdSpendingHistory);

// 광고비 데이터의 최소/최대 날짜 조회 (달력 컴포넌트용)
router.get("/getMinMaxDates", getMinMaxDates);

// 새로운 광고비 데이터 생성 (로그인 필요)
router.post("/new", authMiddleware, createExpense);

// 기존 광고비 데이터 수정 (로그인 필요)
router.put("/update", authMiddleware, updateExpense);

// 광고비 데이터 삭제 (다중 선택 지원)
router.delete("/delete", deleteExpenses);

// ========================================================================================
// 독립 모듈 API - 다른 모듈 의존성 없이 자체 제공
// ========================================================================================

// 병원 목록 조회 (상태가 1인 활성 병원만)
router.get("/hospitals", getHospitals);

// 광고 회사 목록 조회 (상태가 1인 활성 회사만)
router.get("/advertising_companies", getAdvertisingCompanies);

// 엑셀 데이터 대량 업로드 (인증 필요)
router.post("/upload", authMiddleware, uploadAdSpends);

module.exports = router;
