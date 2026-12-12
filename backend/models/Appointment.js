
const mongoose = require("mongoose");

const appointmentSchema = new mongoose.Schema(
  {
    patientName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },

    mobile: {
      type: String,
      required: true,
      trim: true,
    },

    clinicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Clinic",
      required: true,
    },

    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    tokenNumber: {
      type: Number,
      required: true,
    },

    tokenLabel: {
      type: String,
      required: true,
    },

    trackingId: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },

    appointmentDate: {
      type: String,
      required: true,
    },

    status: {
      type: String,
      enum: [
        "waiting",
        "called",
        "completed",
        "skipped",
        "cancelled",
        "no_show",
      ],
      default: "waiting",
    },

    estimatedTime: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// One booking per mobile number per clinic per day
appointmentSchema.index(
  {
    clinicId: 1,
    appointmentDate: 1,
    mobile: 1,
  },
  {
    unique: true,
    name: "unique_daily_patient_booking",
  }
);

appointmentSchema.index({
  clinicId: 1,
  appointmentDate: 1,
  tokenNumber: 1,
});

module.exports = mongoose.model("Appointment", appointmentSchema);
