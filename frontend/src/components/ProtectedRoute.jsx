
import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import api from "../services/api";

export default function ProtectedRoute({ children, allowedRoles = [] }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const verifyUser = async () => {
      const token = localStorage.getItem("mediqueue_token");

      if (!token) {
        if (active) setLoading(false);
        return;
      }

      try {
        const response = await api.get("/auth/me");
        const verifiedUser = response.data.user || response.data;

        if (!verifiedUser?._id || !verifiedUser?.role) {
          throw new Error("Invalid user response");
        }

        if (active) setUser(verifiedUser);
      } catch (error) {
        localStorage.removeItem("mediqueue_token");
        localStorage.removeItem("mediqueue_user");
        localStorage.removeItem("user");

        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    };

    verifyUser();

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-slate-600 font-medium">
          Verifying staff login...
        </p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/staff-login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return children;
}
