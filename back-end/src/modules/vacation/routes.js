// 휴가 모듈 라우트
const express = require("express");
const router = express.Router();

const authMiddleware = require("../../middleware/authMiddleware");
const { getVacationsController } = require("./controllers/readController");
const { createVacationController } = require("./controllers/createController");
const { updateVacationController, deleteVacationController } = require("./controllers/updateController");

router.get("/list", getVacationsController);
router.post("/new", authMiddleware, createVacationController);
router.put("/:id", authMiddleware, updateVacationController);
router.delete("/:id", authMiddleware, deleteVacationController);

module.exports = router;
