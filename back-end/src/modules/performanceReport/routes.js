const express = require("express");

// 내장 컨벤션에 따른 컨트롤러 import
const {
  getPerformanceReport,
  getPerformanceReportExcel,
  getCallClickStats,
  getHourlyClickStats,
} = require("./controllers/readController");

// dbList의 병원 목록 함수 사용
const { getHospitalsList } = require("../dbList/controllers/readController");

const router = express.Router();

// 성과 리포트 조회
router.post("/", getPerformanceReport);
// 성과 리포트 엑셀 다운로드
router.post("/excel", getPerformanceReportExcel);
// 병원 목록 조회
router.get("/hospitals", getHospitalsList);
// 전화 클릭 통계 조회
router.get("/call-stats", getCallClickStats);
// 시간대별 클릭 통계 조회 (엑셀 다운로드용)
router.get("/call-stats/hourly", getHourlyClickStats);

module.exports = router;
