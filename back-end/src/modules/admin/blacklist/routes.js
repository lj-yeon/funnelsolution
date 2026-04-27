// 블랙리스트 관리 라우트
const express = require("express");
const router = express.Router();

// 컨트롤러 import - 직접 함수 호출 방식
const { getAllBlacksController } = require("./controllers/readController");
const { createBlackController } = require("./controllers/createController");
const { deleteBlackController } = require("./controllers/deleteController");

// 블랙리스트 조회
router.get("/list", getAllBlacksController);

// 블랙리스트 생성
router.post("/new", createBlackController);

// 블랙리스트 삭제
router.delete("/:id", deleteBlackController);

module.exports = router;
