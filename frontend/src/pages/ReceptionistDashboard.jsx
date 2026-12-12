
import { useCallback, useEffect, useState } from "react";
import {
  Users,
  Clock,
  CheckCircle,
  XCircle,
  RefreshCw,
  LogOut,
  Search,
  UserPlus,
  Ticket,
  Phone,
  User,
  X,
  Activity,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import socket from "../services/socket";

export default function ReceptionistDashboard() {
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [updatingId, setUpdatingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [addingPatient, setAddingPatient] = useState(false);

  const [form, setForm] = useState({
    patientName: "",
    mobile: "",
  });

  const fetchQueue = useCallback(async () => {
    try {
      const response = await api.get("/queue/today");
      setData(response.data);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load queue");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchQueue();

    socket.on("queue:update", fetchQueue);

    const interval = setInterval(fetchQueue, 30000);

    return () => {
      socket.off("queue:update", fetchQueue);
      clearInterval(interval);
    };
  }, [fetchQueue]);

  const updateStatus = async (id, status) => {
    try {
      setUpdatingId(id);
      setError("");
      setSuccess("");

      await api.patch(`/queue/${id}/status`, { status });

      setSuccess(`Patient marked as ${status}.`);
      await fetchQueue();
    } catch (err) {
      setError(err.response?.data?.message || "Status update failed");
    } finally {
      setUpdatingId(null);
    }
  };

  const addWalkInPatient = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const name = form.patientName.trim();
    const mobile = form.mobile.trim();

    if (name.length < 2) {
      return setError("Please enter a valid patient name.");
    }

    if (!/^[6-9]\d{9}$/.test(mobile)) {
      return setError("Enter a valid 10-digit mobile number.");
    }

    try {
      setAddingPatient(true);

      const response = await api.post("/queue/walk-in", {
        patientName: name,
        mobile,
      });

      setSuccess(
        `Walk-in patient added. Token: ${response.data.appointment.tokenLabel}`
      );

      setForm({ patientName: "", mobile: "" });
      setShowForm(false);

      await fetchQueue();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to add patient");
    } finally {
      setAddingPatient(false);
    }
  };

  const logout = () => {
    localStorage.removeItem("mediqueue_token");
    localStorage.removeItem("mediqueue_user");
    localStorage.removeItem("user");
    navigate("/staff-login");
  };

  const appointments = data?.appointments || [];
  const summary = data?.summary || {};

  const filteredAppointments = appointments.filter((patient) =>
    `${patient.patientName} ${patient.tokenLabel} ${patient.mobile}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const stats = [
    {
      title: "Total",
      value: summary.total || 0,
      icon: Users,
      color: "bg-blue-50 text-blue-600",
    },
    {
      title: "Waiting",
      value: summary.waiting || 0,
      icon: Clock,
      color: "bg-amber-50 text-amber-600",
    },
    {
      title: "Completed",
      value: summary.completed || 0,
      icon: CheckCircle,
      color: "bg-green-50 text-green-600",
    },
    {
      title: "Cancelled",
      value: summary.cancelled || 0,
      icon: XCircle,
      color: "bg-red-50 text-red-600",
    },
  ];

  const statusStyle = {
    waiting: "bg-amber-50 text-amber-700",
    called: "bg-blue-50 text-blue-700",
    completed: "bg-green-50 text-green-700",
    skipped: "bg-orange-50 text-orange-700",
    cancelled: "bg-red-50 text-red-700",
    no_show: "bg-slate-100 text-slate-700",
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-blue-600 font-semibold">
        Loading Receptionist Dashboard...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-8">
      {/* Header */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 text-white p-2.5 rounded-xl">
              <Activity size={23} />
            </div>

            <div>
              <h1 className="font-extrabold text-lg text-slate-900">
                MediQueue
              </h1>
              <p className="text-xs text-slate-500">Receptionist Panel</p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={fetchQueue}
              className="p-2.5 rounded-xl bg-slate-100 text-slate-700"
              aria-label="Refresh"
            >
              <RefreshCw size={19} />
            </button>

            <button
              onClick={logout}
              className="p-2.5 rounded-xl bg-red-50 text-red-600"
              aria-label="Logout"
            >
              <LogOut size={19} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-5 md:py-8">
        {/* Page title */}
        <div className="flex items-start justify-between gap-3 mb-6">
          <div>
            <p className="text-blue-600 text-sm font-semibold">
              Clinic Management
            </p>
            <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900 mt-1">
              Dashboard
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Manage today's patient queue.
            </p>
          </div>

          <button
            onClick={() => setShowForm(true)}
            className="shrink-0 flex items-center gap-2 bg-blue-600 text-white px-3 sm:px-4 py-3 rounded-xl font-bold text-xs sm:text-sm"
          >
            <UserPlus size={18} />
            <span className="hidden xs:inline">Add Patient</span>
            <span className="xs:hidden">Add</span>
          </button>
        </div>

        {/* Messages */}
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-700 border border-red-100 text-sm">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-4 p-3 rounded-xl bg-green-50 text-green-700 border border-green-100 text-sm">
            {success}
          </div>
        )}

        {/* Daily capacity */}
        <div className="bg-white border border-slate-100 rounded-2xl p-4 mb-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs text-slate-500">Daily Patient Limit</p>
              <h3 className="text-xl font-extrabold text-slate-900 mt-1">
                {summary.total || 0} / {summary.dailyPatientLimit || 0}
              </h3>
            </div>

            <span className="text-xs font-semibold bg-blue-50 text-blue-700 px-3 py-2 rounded-full">
              {summary.remainingSlots ?? 0} Slots Left
            </span>
          </div>

          <div className="w-full h-2 rounded-full bg-slate-100 mt-4 overflow-hidden">
            <div
              className="h-full bg-blue-600 rounded-full transition-all"
              style={{
                width: `${
                  summary.dailyPatientLimit
                    ? Math.min(
                        100,
                        ((summary.total || 0) / summary.dailyPatientLimit) * 100
                      )
                    : 0
                }%`,
              }}
            />
          </div>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.title}
                className="bg-white rounded-2xl p-3 sm:p-5 border border-slate-100 shadow-sm"
              >
                <div className={`w-9 h-9 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center ${stat.color}`}>
                  <Icon size={20} />
                </div>

                <p className="text-xs sm:text-sm text-slate-500 mt-3">
                  {stat.title}
                </p>

                <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {stat.value}
                </h3>
              </div>
            );
          })}
        </div>

        {/* Search */}
        <section className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm mb-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-slate-900">Today's Patients</h3>
            <span className="text-xs text-slate-500">
              {filteredAppointments.length} records
            </span>
          </div>

          <div className="relative">
            <Search
              size={19}
              className="absolute left-3 top-3 text-slate-400"
            />

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, mobile or token..."
              className="w-full border border-slate-200 rounded-xl pl-10 pr-4 py-3 text-sm outline-none focus:border-blue-500"
            />
          </div>
        </section>

        {/* Mobile patient cards */}
        <section className="space-y-3">
          {filteredAppointments.map((patient) => (
            <div
              key={patient._id}
              className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 shrink-0 bg-blue-50 text-blue-700 rounded-xl flex items-center justify-center font-extrabold text-sm">
                    {patient.tokenLabel}
                  </div>

                  <div className="min-w-0">
                    <h3 className="font-bold text-slate-900 truncate">
                      {patient.patientName}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                      <Phone size={13} />
                      {patient.mobile}
                    </p>
                  </div>
                </div>

                <span className={`shrink-0 text-xs px-2.5 py-1.5 rounded-full font-bold ${statusStyle[patient.status] || "bg-slate-100 text-slate-600"}`}>
                  {patient.status.replace("_", " ")}
                </span>
              </div>

              {["waiting", "called"].includes(patient.status) && (
                <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-slate-100">
                  <button
                    disabled={updatingId === patient._id}
                    onClick={() => updateStatus(patient._id, "cancelled")}
                    className="bg-red-50 text-red-600 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    disabled={updatingId === patient._id}
                    onClick={() => updateStatus(patient._id, "no_show")}
                    className="bg-slate-100 text-slate-700 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50"
                  >
                    No Show
                  </button>
                </div>
              )}
            </div>
          ))}

          {filteredAppointments.length === 0 && (
            <div className="bg-white rounded-2xl p-10 text-center border border-slate-100">
              <Users size={35} className="mx-auto text-slate-300 mb-3" />
              <p className="text-slate-500 text-sm">No patients found.</p>
            </div>
          )}
        </section>
      </main>

      {/* Add Walk-in Patient Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  Add Walk-in Patient
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Manually add a patient to today's queue.
                </p>
              </div>

              <button
                onClick={() => setShowForm(false)}
                className="p-2 rounded-xl bg-slate-100 text-slate-600"
                aria-label="Close form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={addWalkInPatient} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Patient Name
                </label>

                <div className="relative">
                  <User
                    size={18}
                    className="absolute left-3 top-3.5 text-slate-400"
                  />

                  <input
                    value={form.patientName}
                    onChange={(e) =>
                      setForm({ ...form, patientName: e.target.value })
                    }
                    placeholder="Enter patient name"
                    className="w-full border border-slate-200 rounded-xl py-3 pl-10 pr-3 outline-none focus:border-blue-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Mobile Number
                </label>

                <div className="relative">
                  <Phone
                    size={18}
                    className="absolute left-3 top-3.5 text-slate-400"
                  />

                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={form.mobile}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        mobile: e.target.value.replace(/\D/g, "").slice(0, 10),
                      })
                    }
                    placeholder="10-digit mobile number"
                    className="w-full border border-slate-200 rounded-xl py-3 pl-10 pr-3 outline-none focus:border-blue-500"
                    required
                  />
                </div>
              </div>

              <button
                disabled={addingPatient}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold py-3.5 rounded-xl"
              >
                {addingPatient ? "Adding Patient..." : "Add Patient & Generate Token"}
              </button>
            </form>
          </div>
        </div>
      )}

      <div className="text-center text-xs text-slate-400 mt-8">
        MediQueue • Receptionist Panel
      </div>
    </div>
  );
}
