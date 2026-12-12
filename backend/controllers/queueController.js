
const mongoose = require("mongoose");
const crypto = require("crypto");

const Appointment = require("../models/Appointment");
const DailyQueue = require("../models/DailyQueue");
const Clinic = require("../models/Clinic");

const getTodayDate = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

const emitQueueUpdate = (req, event = "queue:update", payload = {}) => {
  const io = req.app.get("io");

  if (io) {
    io.emit(event, {
      message: "Queue updated",
      timestamp: new Date(),
      ...payload,
    });
  }
};

const getClinic = async (session = null) => {
  let query = Clinic.findOne({ slug: "main-clinic" });

  if (session) query = query.session(session);

  return query;
};

// GET TODAY'S QUEUE
const getTodayQueue = async (req, res) => {
  try {
    const today = getTodayDate();
    const clinic = await getClinic();

    if (!clinic) {
      return res.status(404).json({
        success: false,
        message: "Clinic not found",
      });
    }

    const [appointments, dailyQueue] = await Promise.all([
      Appointment.find({
        clinicId: clinic._id,
        appointmentDate: today,
      })
        .sort({ tokenNumber: 1 })
        .select("-trackingId"),

      DailyQueue.findOne({
        clinicId: clinic._id,
        queueDate: today,
      }),
    ]);

    const summary = {
      total: appointments.length,
      waiting: appointments.filter((a) => a.status === "waiting").length,
      called: appointments.filter((a) => a.status === "called").length,
      completed: appointments.filter((a) => a.status === "completed").length,
      skipped: appointments.filter((a) => a.status === "skipped").length,
      cancelled: appointments.filter((a) => a.status === "cancelled").length,
      noShow: appointments.filter((a) => a.status === "no_show").length,
      currentTokenNumber: dailyQueue?.currentTokenNumber || 0,
      dailyPatientLimit: clinic.dailyPatientLimit,
      isPaused: dailyQueue?.isPaused || false,
      remainingSlots: Math.max(
        0,
        clinic.dailyPatientLimit - (dailyQueue?.bookedCount || 0)
      ),
    };

    return res.status(200).json({
      success: true,
      summary,
      appointments,
    });
  } catch (error) {
    console.error("Queue Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch queue",
    });
  }
};

// CALL NEXT PATIENT
const callNextPatient = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    let nextPatient = null;

    await session.withTransaction(async () => {
      const today = getTodayDate();
      const clinic = await getClinic(session);

      if (!clinic) {
        const error = new Error("Clinic not found");
        error.statusCode = 404;
        throw error;
      }

      const dailyQueue = await DailyQueue.findOne({
        clinicId: clinic._id,
        queueDate: today,
      }).session(session);

      if (dailyQueue?.isPaused) {
        const error = new Error("Queue is paused. Resume it first.");
        error.statusCode = 409;
        throw error;
      }

      const currentPatient = await Appointment.findOne({
        clinicId: clinic._id,
        appointmentDate: today,
        status: "called",
      }).session(session);

      if (currentPatient) {
        const error = new Error(
          "Complete or skip the current patient first"
        );
        error.statusCode = 409;
        throw error;
      }

      const patient = await Appointment.findOneAndUpdate(
        {
          clinicId: clinic._id,
          appointmentDate: today,
          status: "waiting",
        },
        { $set: { status: "called" } },
        {
          returnDocument: "after",
          sort: { tokenNumber: 1 },
          session,
        }
      );

      if (!patient) {
        const error = new Error("No waiting patients available");
        error.statusCode = 404;
        throw error;
      }

      await DailyQueue.findOneAndUpdate(
        {
          clinicId: clinic._id,
          queueDate: today,
        },
        { $set: { currentTokenNumber: patient.tokenNumber } },
        { returnDocument: "after", session }
      );

      nextPatient = patient;
    });

    emitQueueUpdate(req);

    return res.status(200).json({
      success: true,
      message: "Next patient called successfully",
      appointment: nextPatient,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Unable to call next patient",
    });
  } finally {
    await session.endSession();
  }
};

// UPDATE PATIENT STATUS
const updatePatientStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const allowedStatuses = [
      "completed",
      "skipped",
      "cancelled",
      "no_show",
    ];

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID",
      });
    }

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid patient status",
      });
    }

    const appointment = await Appointment.findOneAndUpdate(
      {
        _id: id,
        appointmentDate: getTodayDate(),
        status: { $in: ["waiting", "called"] },
      },
      { $set: { status } },
      { returnDocument: "after" }
    );

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found or already processed",
      });
    }

    emitQueueUpdate(req);

    return res.status(200).json({
      success: true,
      message: `Patient marked as ${status}`,
      appointment,
    });
  } catch (error) {
    console.error("Status Update Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update patient status",
    });
  }
};

// PAUSE / RESUME QUEUE
const setQueuePause = async (req, res) => {
  try {
    const { paused } = req.body;

    if (typeof paused !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "paused must be true or false",
      });
    }

    const today = getTodayDate();
    const clinic = await getClinic();

    if (!clinic) {
      return res.status(404).json({
        success: false,
        message: "Clinic not found",
      });
    }

    const dailyQueue = await DailyQueue.findOneAndUpdate(
      {
        clinicId: clinic._id,
        queueDate: today,
      },
      {
        $set: { isPaused: paused },
        $setOnInsert: {
          bookedCount: 0,
          lastTokenNumber: 0,
          currentTokenNumber: 0,
        },
      },
      {
        upsert: true,
        returnDocument: "after",
        setDefaultsOnInsert: true,
      }
    );

    emitQueueUpdate(req);

    return res.status(200).json({
      success: true,
      message: paused ? "Queue paused" : "Queue resumed",
      isPaused: dailyQueue.isPaused,
    });
  } catch (error) {
    console.error("Queue Pause Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to change queue status",
    });
  }
};

// RECALL CURRENT PATIENT
const recallPatient = async (req, res) => {
  try {
    const today = getTodayDate();
    const clinic = await getClinic();

    if (!clinic) {
      return res.status(404).json({
        success: false,
        message: "Clinic not found",
      });
    }

    const currentPatient = await Appointment.findOne({
      clinicId: clinic._id,
      appointmentDate: today,
      status: "called",
    }).select("-trackingId");

    if (!currentPatient) {
      return res.status(404).json({
        success: false,
        message: "No active patient to recall",
      });
    }

    emitQueueUpdate(req, "queue:recall", {
      tokenLabel: currentPatient.tokenLabel,
      patientName: currentPatient.patientName,
    });

    return res.status(200).json({
      success: true,
      message: `${currentPatient.tokenLabel} recalled successfully`,
      appointment: currentPatient,
    });
  } catch (error) {
    console.error("Recall Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to recall patient",
    });
  }
};

// RECEPTIONIST: ADD WALK-IN PATIENT
const addWalkInPatient = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const patientName = String(req.body.patientName || "").trim();
    const mobile = String(req.body.mobile || "").trim();

    if (patientName.length < 2 || patientName.length > 60) {
      return res.status(400).json({
        success: false,
        message: "Patient name must be between 2 and 60 characters",
      });
    }

    if (!/^[6-9]\d{9}$/.test(mobile)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid 10-digit mobile number",
      });
    }

    let newAppointment = null;

    await session.withTransaction(async () => {
      const today = getTodayDate();
      const clinic = await getClinic(session);

      if (!clinic) {
        const error = new Error("Clinic not found");
        error.statusCode = 404;
        throw error;
      }

      if (!clinic.doctorId) {
        const error = new Error("Doctor is not assigned to this clinic");
        error.statusCode = 400;
        throw error;
      }

      const existing = await Appointment.findOne({
        clinicId: clinic._id,
        appointmentDate: today,
        mobile,
      }).session(session);

      if (existing) {
        const error = new Error(
          `This mobile number already has token ${existing.tokenLabel}`
        );
        error.statusCode = 409;
        throw error;
      }

      await DailyQueue.findOneAndUpdate(
        {
          clinicId: clinic._id,
          queueDate: today,
        },
        {
          $setOnInsert: {
            bookedCount: 0,
            lastTokenNumber: 0,
            currentTokenNumber: 0,
            isPaused: false,
          },
        },
        {
          upsert: true,
          returnDocument: "after",
          setDefaultsOnInsert: true,
          session,
        }
      );

      const dailyQueue = await DailyQueue.findOneAndUpdate(
        {
          clinicId: clinic._id,
          queueDate: today,
          bookedCount: { $lt: clinic.dailyPatientLimit },
        },
        {
          $inc: {
            bookedCount: 1,
            lastTokenNumber: 1,
          },
        },
        {
          returnDocument: "after",
          session,
        }
      );

      if (!dailyQueue) {
        const error = new Error("Today's patient limit has been reached");
        error.statusCode = 409;
        throw error;
      }

      const tokenNumber = dailyQueue.lastTokenNumber;
      const averageMinutes = clinic.averageConsultationMinutes || 10;

      const activeAhead = await Appointment.countDocuments({
        clinicId: clinic._id,
        appointmentDate: today,
        status: { $in: ["waiting", "called"] },
      }).session(session);

      const estimatedTime = new Date(
        Date.now() + activeAhead * averageMinutes * 60 * 1000
      );

      const [created] = await Appointment.create(
        [
          {
            patientName,
            mobile,
            clinicId: clinic._id,
            doctorId: clinic.doctorId,
            tokenNumber,
            tokenLabel: `Q-${String(tokenNumber).padStart(3, "0")}`,
            trackingId: crypto.randomBytes(24).toString("hex"),
            appointmentDate: today,
            status: "waiting",
            estimatedTime,
          },
        ],
        { session }
      );

      newAppointment = created;
    });

    emitQueueUpdate(req);

    return res.status(201).json({
      success: true,
      message: "Walk-in patient added successfully",
      appointment: newAppointment,
    });
  } catch (error) {
    console.error("Walk-in Error:", error);

    return res.status(error.statusCode || (error.code === 11000 ? 409 : 500)).json({
      success: false,
      message:
        error.code === 11000
          ? "This mobile number already has a booking today"
          : error.message || "Unable to add walk-in patient",
    });
  } finally {
    await session.endSession();
  }
};

module.exports = {
  getTodayQueue,
  callNextPatient,
  updatePatientStatus,
  setQueuePause,
  recallPatient,
  addWalkInPatient,
};
