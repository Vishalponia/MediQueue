
const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/authorizeRoles");

const {
  getTodayQueue,
  callNextPatient,
  updatePatientStatus,
  setQueuePause,
  recallPatient,
  addWalkInPatient,
} = require("../controllers/queueController");

router.use(protect);

router.get(
  "/today",
  authorizeRoles("admin", "doctor", "receptionist"),
  getTodayQueue
);

router.patch(
  "/call-next",
  authorizeRoles("admin", "doctor"),
  callNextPatient
);

router.patch(
  "/pause",
  authorizeRoles("admin", "doctor"),
  setQueuePause
);

router.post(
  "/recall",
  authorizeRoles("admin", "doctor"),
  recallPatient
);

router.post(
  "/walk-in",
  authorizeRoles("admin", "receptionist"),
  addWalkInPatient
);

router.patch(
  "/:id/status",
  authorizeRoles("admin", "doctor", "receptionist"),
  updatePatientStatus
);

module.exports = router;
