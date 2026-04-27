const express = require("express");
const { getMainReportSearch, getMediaPerformanceReport, getComparisonReport, getHospitalCohorts } = require("./controllers/readController");
const { getHospitals, getAdvertisingCompanies } = require("./controllers/listController");
const { getCohortsByHospital, getHospitalInfo, updateHospitalInfo } = require("./controllers/revenueController");
const { getAllHospitalsRecentCohortData, getAllHospitalsByDate } = require("./controllers/allHospitalsController");
const router = express.Router();

router.post("/search", getMainReportSearch);
router.post("/media", getMediaPerformanceReport);
router.post("/compare", getComparisonReport);
router.get("/cohort", getHospitalCohorts);

// ==================== ALL HOSPITALS ROUTES ====================
router.post("/all-hospitals", getAllHospitalsRecentCohortData);
router.post("/all-hospitals-by-date", getAllHospitalsByDate);

// ==================== LIST ROUTES ====================
router.get("/hospitals", getHospitals);
router.get("/advertising_companies", getAdvertisingCompanies);

// ==================== REVENUE ROUTES ====================
router.get("/cohort/by-hospital", getCohortsByHospital);
router.get("/hospital/info/:id", getHospitalInfo);
router.put("/hospital/info/:id", updateHospitalInfo);

module.exports = router;