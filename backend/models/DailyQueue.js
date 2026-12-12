
const mongoose = require("mongoose");

const dailyQueueSchema = new mongoose.Schema(
  {
    clinicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Clinic",
      required: true,
    },

    queueDate: {
      type: String,
      required: true,
    },

    bookedCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    lastTokenNumber: {
      type: Number,
      default: 0,
      min: 0,
    },

    currentTokenNumber: {
      type: Number,
      default: 0,
      min: 0,
    },

    isPaused: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

dailyQueueSchema.index(
  { clinicId: 1, queueDate: 1 },
  { unique: true }
);

module.exports = mongoose.model("DailyQueue", dailyQueueSchema);
