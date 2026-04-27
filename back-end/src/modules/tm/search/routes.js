const express = require("express");
const multer = require("multer");

// Multer configuration for file upload
const storage = multer.memoryStorage();
const upload = multer({ storage });

// Import controllers from separated files
const { getActiveUsersController } = require("./controllers/userController");
const { addDBController } = require("./controllers/customerController");
const {
  searchMainDataController,
  searchMainAllDataController,
  checkDuplicateForHospitalController
} = require("./controllers/searchController");
const { updateUserIdController } = require("./controllers/tmController");
const { updateDataStatusByTm } = require("./controllers/dataStatusController");
const { duplicateSearchController } = require("./controllers/duplicateController");
const { getHospitalsController, getAdvertisingCompaniesController, getHospitalByPhoneController, getHospitalByPhoneAllController } = require("./controllers/hospitalController");
const { postTmData } = require("./controllers/excelController");
const { uploadCustomerExcel } = require("./controllers/uploadController");
const { getUrlCodesController } = require("./controllers/urlCodeController");

const authMiddleware = require("../../../middleware/authMiddleware");

const router = express.Router();

router.get("/user", getActiveUsersController);
router.get("/hospitals", getHospitalsController);
router.get("/advertising_companies", getAdvertisingCompaniesController);
router.get("/hospital-by-phone", getHospitalByPhoneController);
router.get("/hospital-by-phone-all", getHospitalByPhoneAllController);
router.post("/simpledb", addDBController);

router.post("/main", authMiddleware, searchMainDataController);
router.post("/main-all", authMiddleware, searchMainAllDataController);

router.put("/user", updateUserIdController);

router.put("/delete", updateDataStatusByTm);

router.post("/duplicate", duplicateSearchController);

// 병원별 중복 체크 (user_id 74 전용)
router.post("/duplicate-for-hospital", authMiddleware, checkDuplicateForHospitalController);

router.post("/tm-excel", upload.single("file"), postTmData);

// 간단한 고객 DB 엑셀 업로드 (날짜, 이름, 전화번호, 코드)
router.post("/upload-customer-excel", upload.single("file"), uploadCustomerExcel);

router.get("/url-codes", getUrlCodesController);

module.exports = router;