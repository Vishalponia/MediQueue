
require("dotenv").config();

const mongoose = require("mongoose");
const User = require("../models/User");
const Clinic = require("../models/Clinic");

const createStaff = async (staffData) => {
  let user = await User.findOne({ email: staffData.email });

  if (!user) {
    user = await User.create(staffData);
    console.log(`${staffData.role} account created`);
  } else {
    console.log(`${staffData.role} account already exists`);
  }

  return user;
};

const seedData = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connected");

    const requiredEnv = [
      "ADMIN_EMAIL",
      "ADMIN_PASSWORD",
      "ADMIN_MOBILE",
      "DOCTOR_EMAIL",
      "DOCTOR_PASSWORD",
      "DOCTOR_MOBILE",
      "RECEPTIONIST_EMAIL",
      "RECEPTIONIST_PASSWORD",
      "RECEPTIONIST_MOBILE",
    ];

    for (const key of requiredEnv) {
      if (!process.env[key]) {
        throw new Error(`${key} is missing in .env`);
      }
    }

    const admin = await createStaff({
      name: "MediQueue Admin",
      email: process.env.ADMIN_EMAIL,
      mobile: process.env.ADMIN_MOBILE,
      password: process.env.ADMIN_PASSWORD,
      role: "admin",
    });

    const doctor = await createStaff({
      name: "Clinic Doctor",
      email: process.env.DOCTOR_EMAIL,
      mobile: process.env.DOCTOR_MOBILE,
      password: process.env.DOCTOR_PASSWORD,
      role: "doctor",
    });

    const receptionist = await createStaff({
      name: "Clinic Receptionist",
      email: process.env.RECEPTIONIST_EMAIL,
      mobile: process.env.RECEPTIONIST_MOBILE,
      password: process.env.RECEPTIONIST_PASSWORD,
      role: "receptionist",
    });

    const clinic = await Clinic.findOneAndUpdate(
      { slug: "main-clinic" },
      {
        $set: {
          name: "MediQueue Clinic",
          address: "Hathras, Uttar Pradesh",
          phone: process.env.CLINIC_PHONE || "9999999999",
          doctorId: doctor._id,
          dailyPatientLimit: 50,
          averageConsultationMinutes: 10,
          isActive: true,
        },
        $setOnInsert: {
          slug: "main-clinic",
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
      }
    );

    console.log("\nSeed completed successfully");
    console.log("Clinic:", clinic.name);
    console.log("Admin:", admin.email);
    console.log("Doctor:", doctor.email);
    console.log("Receptionist:", receptionist.email);

  } catch (error) {
    console.error("Seed Error:", error.message);
  } finally {
    await mongoose.disconnect();
  }
};

seedData();