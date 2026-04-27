const express = require("express");
const { getTmData, getTmDataExcel } = require("./controllers/listController");
const { getHospitals, getUsers, getAdvertisingCompanies } = require("./controllers/filterController");
const authMiddleware = require("../../../middleware/authMiddleware");

const router = express.Router();

// TM 데이터 조회 라우트 (인증 필수)
router.get("/list", authMiddleware, getTmData);
router.get("/list/excel", authMiddleware, getTmDataExcel);

// 필터 데이터 조회 라우트 (인증 필수 - 보안 강화)
router.get("/filter/hospital", authMiddleware, getHospitals);
router.get("/filter/users", authMiddleware, getUsers);
router.get("/filter/advertising-companies", authMiddleware, getAdvertisingCompanies);

module.exports = router;