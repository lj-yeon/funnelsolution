// 로그인 모듈 라우트
const express = require("express");
const router = express.Router();

// 컨트롤러 import - 직접 함수 호출 방식
const { userLogin } = require("./controllers/authController");

// 로그인 엔드포인트
router.post("/login", userLogin);

module.exports = router;