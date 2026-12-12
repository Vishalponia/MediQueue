
const express = require("express");
const router = express.Router();

const {
  bookAppointment,
  getAppointmentStatus,
  checkPatientStatus,
} = require("../controllers/appointmentController");

// Patient booking
router.post("/book", bookAppointment);

// Patient status using name and mobile
router.post("/check-status", checkPatientStatus);

// Patient status using private tracking ID
router.get("/track/:trackingId", getAppointmentStatus);

module.exports = router;
