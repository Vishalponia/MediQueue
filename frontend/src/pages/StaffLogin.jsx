
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LockKeyhole, Activity } from "lucide-react";
import api from "../services/api";

function StaffLogin() {
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { data } = await api.post("/auth/login", {
        email: form.email.trim().toLowerCase(),
        password: form.password,
      });

      if (!data.token || !data.user) {
        throw new Error("Invalid login response from server");
      }

      localStorage.setItem("mediqueue_token", data.token);
      localStorage.setItem("mediqueue_user", JSON.stringify(data.user));

      if (data.user.role === "doctor" || data.user.role === "admin") {
        navigate("/doctor-dashboard", { replace: true });
      } else if (data.user.role === "receptionist") {
        navigate("/receptionist-dashboard", { replace: true });
      } else {
        localStorage.removeItem("mediqueue_token");
        localStorage.removeItem("mediqueue_user");
        setError("This account does not have staff access.");
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to connect to backend."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-[calc(100vh-80px)] items-center justify-center bg-slate-50 px-5 py-12">
      <div className="w-full max-w-md rounded-3xl border border-slate-100 bg-white p-8 shadow-xl shadow-slate-200/60 sm:p-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
          <LockKeyhole size={30} />
        </div>

        <div className="mt-6 text-center">
          <div className="flex items-center justify-center gap-2 text-sm font-bold text-blue-600">
            <Activity size={17} /> MediQueue Staff Portal
          </div>
          <h1 className="mt-3 text-3xl font-extrabold text-slate-900">
            Welcome Back
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Login to manage your clinic queue.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          {error && (
            <div className="rounded-xl bg-red-50 p-3 text-sm text-red-600">
              {error}
            </div>
          )}

          <div>
            <label className="mb-2 block text-sm font-bold text-slate-700">
              Email Address
            </label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) =>
                setForm({ ...form, email: e.target.value })
              }
              placeholder="staff@clinic.com"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-bold text-slate-700">
              Password
            </label>
            <input
              type="password"
              required
              value={form.password}
              onChange={(e) =>
                setForm({ ...form, password: e.target.value })
              }
              placeholder="Enter your password"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-blue-600 py-4 font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="mt-7 text-center text-xs text-slate-400">
          Authorized clinic staff only. Patient login is not required.
        </p>
      </div>
    </main>
  );
}

export default StaffLogin;