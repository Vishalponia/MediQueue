
const mongoose = require("mongoose");
const crypto = require("crypto");

const Clinic = require("../models/Clinic");
const DailyQueue = require("../models/DailyQueue");
const Appointment = require("../models/Appointment");

// Current date according to Indian Standard Time
const getTodayDate = () => {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
};

const normalizeName = (name) =>
  name.trim().replace(/\s+/g, " ").toLowerCase();

const appointmentResponse = (appointment, alreadyBooked = false) => ({
  patientName: appointment.patientName,
  tokenNumber: appointment.tokenNumber,
  tokenLabel: appointment.tokenLabel,
  appointmentDate: appointment.appointmentDate,
  estimatedTime: appointment.estimatedTime,
  status: appointment.status,
  trackingId: appointment.trackingId,
  alreadyBooked,
});

// BOOK TOKEN
const bookAppointment = async (req, res) => {
  const { patientName, mobile } = req.body;

  if (!patientName || !mobile) {
    return res.status(400).json({
      success: false,
      message: "Patient name and mobile number are required.",
    });
  }

  const cleanName = patientName.trim().replace(/\s+/g, " ");
  const cleanMobile = String(mobile).replace(/\s+/g, "");

  if (cleanName.length < 2 || cleanName.length > 60) {
    return res.status(400).json({
      success: false,
      message: "Name must be between 2 and 60 characters.",
    });
  }

  if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
    return res.status(400).json({
      success: false,
      message: "Enter a valid 10-digit Indian mobile number.",
    });
  }

  const clinic = await Clinic.findOne({
    slug: "main-clinic",
    isActive: true,
  });

  if (!clinic) {
    return res.status(404).json({
      success: false,
      message: "Clinic is currently unavailable.",
    });
  }

  const today = getTodayDate();
  const session = await mongoose.startSession();

  let createdAppointment = null;
  let existingAppointment = null;

  try {
    await session.withTransaction(async () => {
      // Check whether this mobile already has a token today
      existingAppointment = await Appointment.findOne({
        clinicId: clinic._id,
        appointmentDate: today,
        mobile: cleanMobile,
      })
        .select("+trackingId")
        .session(session);

      if (existingAppointment) {
        if (
          normalizeName(existingAppointment.patientName) !==
          normalizeName(cleanName)
        ) {
          const error = new Error(
            "This mobile number already has a booking today. Please enter the same patient name used for that booking."
          );
          error.statusCode = 409;
          throw error;
        }

        // Same patient: return their existing token, do not create another
        return;
      }

      // Create today's queue if it does not exist
      let dailyQueue = await DailyQueue.findOne({
        clinicId: clinic._id,
        queueDate: today,
      }).session(session);

      if (!dailyQueue) {
        await DailyQueue.create(
          [
            {
              clinicId: clinic._id,
              queueDate: today,
            },
          ],
          { session }
        );
      }

      // Atomically reserve next token within the daily limit
      const updatedQueue = await DailyQueue.findOneAndUpdate(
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
          new: true,
          session,
        }
      );

      if (!updatedQueue) {
        const error = new Error("Today's token limit has been reached.");
        error.statusCode = 409;
        throw error;
      }

      const tokenNumber = updatedQueue.lastTokenNumber;
      const tokenLabel = `Q-${String(tokenNumber).padStart(3, "0")}`;

      const estimatedTime = new Date(
        Date.now() +
          (tokenNumber - 1) *
            clinic.averageConsultationMinutes *
            60 *
            1000
      );

      const trackingId = crypto.randomBytes(24).toString("hex");

      const [appointment] = await Appointment.create(
        [
          {
            patientName: cleanName,
            mobile: cleanMobile,
            clinicId: clinic._id,
            doctorId: clinic.doctorId,
            tokenNumber,
            tokenLabel,
            trackingId,
            appointmentDate: today,
            estimatedTime,
          },
        ],
        { session }
      );

      createdAppointment = appointment;
    });

    if (existingAppointment) {
      return res.status(200).json({
        success: true,
        alreadyBooked: true,
        message: "You already have a token booked today.",
        appointment: appointmentResponse(existingAppointment, true),
      });
    }

    return res.status(201).json({
      success: true,
      alreadyBooked: false,
      message: "Token booked successfully.",
      appointment: appointmentResponse(createdAppointment),
    });
  } catch (error) {
    console.error("Booking Error:", error);

    // If two booking requests arrive together, the unique index
    // prevents the second request from creating another token.
    if (error.code === 11000) {
      const existing = await Appointment.findOne({
        clinicId: clinic._id,
        appointmentDate: today,
        mobile: cleanMobile,
      }).select("+trackingId");

      if (existing) {
        if (normalizeName(existing.patientName) !== normalizeName(cleanName)) {
          return res.status(409).json({
            success: false,
            message: "This mobile number already has a booking today. Please use the same patient name.",
          });
        }

        return res.status(200).json({
          success: true,
          alreadyBooked: true,
          message: "You already have a token booked today.",
          appointment: appointmentResponse(existing, true),
        });
      }
    }

    return res.status(error.statusCode || 500).json({
      success: false,
      message:
        error.statusCode === 409
          ? error.message
          : "Unable to book token. Please try again.",
    });
  } finally {
    await session.endSession();
  }
};

// Shared function to prepare patient status response
const buildStatusResponse = async (appointment) => {
  const today = getTodayDate();
  const clinic = appointment.clinicId;

  const dailyQueue = await DailyQueue.findOne({
    clinicId: clinic._id,
    queueDate: today,
  });

  const currentPatient = await Appointment.findOne({
    clinicId: clinic._id,
    appointmentDate: today,
    status: "called",
  }).select("tokenNumber tokenLabel");

  const patientsAhead = await Appointment.countDocuments({
    clinicId: clinic._id,
    appointmentDate: today,
    tokenNumber: { $lt: appointment.tokenNumber },
    status: { $in: ["waiting", "called"] },
  });

  return {
    patientName: appointment.patientName,
    tokenNumber: appointment.tokenNumber,
    tokenLabel: appointment.tokenLabel,
    appointmentDate: appointment.appointmentDate,
    status: appointment.status,
    estimatedTime: appointment.estimatedTime,
    patientsAhead,
    clinicName: clinic.name,
    currentServing: currentPatient
      ? {
          tokenNumber: currentPatient.tokenNumber,
          tokenLabel: currentPatient.tokenLabel,
          status: "called",
        }
      : null,
    totalBooked: dailyQueue?.bookedCount || 0,
  };
};

// CHECK STATUS USING NAME + MOBILE

// CHECK STATUS USING MOBILE NUMBER ONLY
const checkPatientStatus = async (req, res) => {
  try {
    const cleanMobile = String(req.body.mobile || "").replace(/\s+/g, "");

    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      return res.status(400).json({
        success: false,
        message: "कृपया सही 10 अंकों का मोबाइल नंबर दर्ज करें।",
      });
    }

    const today = getTodayDate();

    const clinic = await Clinic.findOne({
      slug: "main-clinic",
      isActive: true,
    });

    if (!clinic) {
      return res.status(404).json({
        success: false,
        message: "क्लिनिक अभी उपलब्ध नहीं है।",
      });
    }

    // Find appointment using mobile number only
    const appointment = await Appointment.findOne({
      clinicId: clinic._id,
      appointmentDate: today,
      mobile: cleanMobile,
    })
      .populate("clinicId", "name averageConsultationMinutes")
      .select("+trackingId");

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "इस मोबाइल नंबर से आज की कोई बुकिंग नहीं मिली।",
      });
    }

    const status = await buildStatusResponse(appointment);
    status.trackingId = appointment.trackingId;

    return res.status(200).json({
      success: true,
      appointment: status,
    });
  } catch (error) {
    console.error("Patient Status Error:", error);

    return res.status(500).json({
      success: false,
      message: "स्टेटस चेक नहीं हो पाया। कृपया दोबारा कोशिश करें।",
    });
  }
};

// CHECK STATUS USING PRIVATE TRACKING ID
const getAppointmentStatus = async (req, res) => {
  try {
    const { trackingId } = req.params;
    const today = getTodayDate();

    const appointment = await Appointment.findOne({
      trackingId,
      appointmentDate: today,
    }).populate("clinicId", "name averageConsultationMinutes");

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found for today.",
      });
    }

    const status = await buildStatusResponse(appointment);

    return res.status(200).json({
      success: true,
      appointment: status,
    });
  } catch (error) {
    console.error("Status Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch appointment status.",
    });
  }
};

module.exports = {
  bookAppointment,
  getAppointmentStatus,
  checkPatientStatus,
};
