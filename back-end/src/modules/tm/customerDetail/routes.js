// 고객 상세 정보 관리 모듈 라우터
// 고객 데이터 조회, TM 데이터 생성/수정 기능 제공

const express = require("express");
const { getCustomerById } = require("./controllers/customerController");
const { createOrUpdateCustomerData } = require("./controllers/tmDataController");
const authMiddleware = require("../../../middleware/authMiddleware");

const router = express.Router();

// 고객 상세 정보 조회 (관련 고객, TM 데이터 포함)
router.get("/:customer_id", authMiddleware, getCustomerById);

// 고객 TM 데이터 생성 또는 수정
router.post("/:customer_id", authMiddleware, createOrUpdateCustomerData);

module.exports = router;