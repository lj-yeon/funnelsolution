const express = require("express");
const {
  getNoticesController,
  getNoticeByIdController,
} = require("./controllers/readController");
const {
  createNoticeController,
} = require("./controllers/createController");
const {
  updateNoticeController,
  deleteNoticeController,
} = require("./controllers/updateController");
const authMiddleware = require("../../../middleware/authMiddleware");

const router = express.Router();

// 공지사항 조회 라우트
router.get("/list", getNoticesController);
router.get("/:id", getNoticeByIdController);

// 공지사항 생성 라우트 (인증 필요)
router.post("/new", authMiddleware, createNoticeController);

// 공지사항 수정, 삭제 라우트 (인증 필요)
router.put("/:id", authMiddleware, updateNoticeController);
router.delete("/:id", authMiddleware, deleteNoticeController);

module.exports = router;