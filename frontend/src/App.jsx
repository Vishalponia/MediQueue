
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";

import Home from "./pages/Home";
import StaffLogin from "./pages/StaffLogin";
import PatientBooking from "./pages/PatientBooking";
import QueueStatus from "./pages/QueueStatus";
import ReceptionistDashboard from "./pages/ReceptionistDashboard";
import DoctorDashboard from "./pages/DoctorDashboard";

function App() {
  return (
    <BrowserRouter>
      <Navbar />

      <Routes>
        <Route path="/" element={<Home />} />

        <Route path="/staff-login" element={<StaffLogin />} />

        <Route path="/book-token" element={<PatientBooking />} />

        <Route path="/queue-status" element={<QueueStatus />} />

        <Route
          path="/receptionist-dashboard"
          element={
            <ProtectedRoute allowedRoles={["admin", "receptionist"]}>
              <ReceptionistDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/doctor-dashboard"
          element={
            <ProtectedRoute allowedRoles={["admin", "doctor"]}>
              <DoctorDashboard />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
