const express = require("express");

// 조회 관련 컨트롤러
const {
  getHospitalFinances,
  getCohortsByHospital,
  getHospitalFinancesCohort,
  getHospitalInfo,
  getHospitalsList,
  getRecommendedCohort,
} = require("./controllers/readController");

// 생성 관련 컨트롤러
const {
  createHospitalFinance,
  createHospitalFinanceCohort,
} = require("./controllers/createController");

// 수정 관련 컨트롤러
const {
  updateHospitalFinance,
  updateHospitalFinanceCohort,
  updateHospitalInfo,
} = require("./controllers/updateController");

// 삭제 관련 컨트롤러
const {
  deleteHospitalFinance,
} = require("./controllers/deleteController");

const router = express.Router();

// 병원 재정 데이터 CRUD
router.get("/list", getHospitalFinances);
router.post("/list", createHospitalFinance);
router.put("/list/:id", updateHospitalFinance);
router.delete("/list/:id", deleteHospitalFinance);

// 기수(코호트) 관리
router.get("/cohort/by-hospital", getCohortsByHospital);
router.get("/cohort/list", getHospitalFinancesCohort);
router.get("/cohort/recommended/:hospitalId", getRecommendedCohort);
router.put("/cohort/list/:id", updateHospitalFinanceCohort);
router.post("/cohort/add", createHospitalFinanceCohort);

// 병원 정보 관리
router.get("/hospital/info/:id", getHospitalInfo);
router.put("/hospital/info/:id", updateHospitalInfo);

// 병원 목록 조회
router.get("/hospitals", getHospitalsList);

module.exports = router;