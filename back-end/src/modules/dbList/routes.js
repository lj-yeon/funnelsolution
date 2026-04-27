// modules/dbList/routes.js
const express = require("express");
const authMiddleware = require("../../middleware/authMiddleware");

// 컨벤션에 따른 컨트롤러 import (직접 함수 호출 방식)
const {
  getMinMaxDates,
  fetchFilteredCustomerData,
  fetchCustomerById,
  getCustomerByIpOrPhone,
  fetchTaxData,
  getHospitalsList,
  getAdvertisingCompaniesList,
  fetchExcelCustomerData,
  refreshDuplicateCache,
  // fetchMetricData, // 비활성화됨
} = require("./controllers/readController");

const {
  submitCustomerData,
} = require("./controllers/createController");

const {
  updateCustomerData,
  updateDataStatusController,
} = require("./controllers/updateController");

const {
  getUserSettings,
  updateUserSettings,
} = require("./controllers/userSettingsController");

const {
  handleDeleteCustomers,
} = require("./controllers/deleteController");

const router = express.Router();

// ==================== READ ROUTES ====================
router.get("/getMinMaxDates", authMiddleware, getMinMaxDates);
router.get("/hospitals", authMiddleware, getHospitalsList);
router.get("/advertising-companies", authMiddleware, getAdvertisingCompaniesList);
router.post("/search", authMiddleware, fetchFilteredCustomerData);
router.post("/searchtax", authMiddleware, fetchTaxData);
router.post("/duplicate", authMiddleware, getCustomerByIpOrPhone);
router.post("/refresh-cache", authMiddleware, refreshDuplicateCache);
// router.post("/metrics", fetchMetricData); // 비활성화됨
router.post("/excel", authMiddleware, fetchExcelCustomerData);

// ==================== CREATE ROUTES ====================
router.post("/", authMiddleware, submitCustomerData);

// ==================== UPDATE ROUTES ====================
router.put("/:id", authMiddleware, updateCustomerData);
router.patch("/update-status", authMiddleware, updateDataStatusController);

// ==================== USER SETTINGS ROUTES ====================
router.get("/user-settings/:userId", authMiddleware, getUserSettings);
router.put("/user-settings/:userId", authMiddleware, updateUserSettings);

// ==================== DELETE ROUTES ====================
router.delete("/delete", authMiddleware, handleDeleteCustomers);

// ==================== DYNAMIC ROUTES (MUST BE LAST) ====================
router.get("/:id", authMiddleware, fetchCustomerById);

module.exports = router;