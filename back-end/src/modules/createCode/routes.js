// modules/createCode/routes.js
const express = require("express");
const { createUrlCode, createClickRecord, incrementRequestCount } = require("./controllers/createController");
const { getCodesList, getUrlCodeData, getRecentCodes } = require("./controllers/readController");
const { updateUrlCode } = require("./controllers/updateController");
const { deleteUrlCode, deleteCallStats } = require("./controllers/deleteController");
const { getHospitalsList, getEventsList, getAdvertisingCompaniesList, getNextMaterialNumber } = require("./controllers/dataController");
const { getOptions, createOption, updateOption, deleteOption } = require("./controllers/optionController");
const { getPresignedUrl } = require("./controllers/presignedController");
const authMiddleware = require("../../middleware/authMiddleware");

const router = express.Router();

// 코드 관리 라우트
router.post("/new", authMiddleware, createUrlCode);
router.get("/recent", authMiddleware, getRecentCodes);
router.get("/list", authMiddleware, getCodesList);
router.put("/update/:id", authMiddleware, updateUrlCode);
router.delete("/delete/:id", authMiddleware, deleteUrlCode);
router.delete("/call-stats/:id", authMiddleware, deleteCallStats);

// 데이터 조회 라우트
router.get("/hospitals", getHospitalsList);
router.get("/events", getEventsList);
router.get("/advertising-companies", getAdvertisingCompaniesList);

// 옵션 CRUD 라우트
router.get("/options", getOptions);
router.post("/options", authMiddleware, createOption);
router.put("/options/:id", authMiddleware, updateOption);
router.delete("/options/:id", authMiddleware, deleteOption);

// 소재번호 다음 번호 조회
router.get("/next-material-number", getNextMaterialNumber);

// Presigned URL 생성
router.get("/presigned", authMiddleware, getPresignedUrl);

// 카운트 증가 라우트
router.post("/request-count/:id", incrementRequestCount);

// 접속 관련 라우트
router.get("/:urlCode", getUrlCodeData);
router.post("/:urlCode", createClickRecord);

module.exports = router;