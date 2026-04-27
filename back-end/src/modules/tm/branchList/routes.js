const express = require("express");
const router = express.Router();
const {
  getDBBranchesByHospitals,
  getAdCompanyStats,
} = require("./controllers/dbController");

const {
  getTMBranchesByHospitals,
  getTMVisitStatusStats,
} = require("./controllers/tmController");

const {
  getAllActiveHospitals,
} = require("./controllers/hospitalController");

// 선택된 병원들의 DB 데이터 조회
router.get("/db/branches", getDBBranchesByHospitals);

// 선택된 병원들의 DB 데이터 광고회사별 기간 집계
router.post("/db/stats", getAdCompanyStats);

// 선택된 병원들의 TM 데이터 조회
router.get("/tm/branches", getTMBranchesByHospitals);

// 선택된 병원들의 TM 데이터 기간별 방문상태 집계
router.post("/tm/stats", getTMVisitStatusStats);

// 모든 활성 병원 목록 조회
router.get("/hospitals", getAllActiveHospitals);

module.exports = router;