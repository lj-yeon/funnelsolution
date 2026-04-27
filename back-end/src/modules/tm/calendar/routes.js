// 캘린더 모듈 라우터
// 병원별 예약 캘린더 데이터 조회 및 관리

const express = require("express");
const { getReservations, getHospitals } = require("./controllers/readController");
const authMiddleware = require("../../../middleware/authMiddleware");

const router = express.Router();

// 병원 목록 조회 (인증 필수)
router.get("/hospitals", authMiddleware, getHospitals);

// 병원별 월별 예약 캘린더 데이터 조회 (인증 필수)
router.get("/reservations", authMiddleware, getReservations);

module.exports = router;