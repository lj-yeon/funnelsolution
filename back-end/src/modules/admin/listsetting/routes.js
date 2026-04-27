const express = require("express");
const {
  getHospitals,
  addHospital,
  updateHospital,
  deleteHospital,
  getHospitalsPage,
} = require("./controllers/hospitalController");
const {
  getEvents,
  addEvent,
  updateEvent,
  deleteEvent,
  getEventsPage,
} = require("./controllers/eventController");
const {
  getAdvertisingCompanies,
  addAdvertisingCompany,
  updateAdvertisingCompany,
  deleteAdvertisingCompany,
  getAdvertisingCompaniesPage,
} = require("./controllers/advertisingController");

const router = express.Router();

router.get("/hospitals", getHospitals);
router.get("/hospitalsPage", getHospitalsPage);
router.post("/hospitals", addHospital);
router.put("/hospitals/:id", updateHospital);
router.delete("/hospitals/:id", deleteHospital);

router.get("/events", getEvents);
router.get("/eventsPage", getEventsPage);
router.post("/events", addEvent);
router.put("/events/:id", updateEvent);
router.delete("/events/:id", deleteEvent);

router.get("/advertising_companies", getAdvertisingCompanies);
router.get("/advertising_companiesPage", getAdvertisingCompaniesPage);
router.post("/advertising_companies", addAdvertisingCompany);
router.put("/advertising_companies/:id", updateAdvertisingCompany);
router.delete("/advertising_companies/:id", deleteAdvertisingCompany);

module.exports = router;