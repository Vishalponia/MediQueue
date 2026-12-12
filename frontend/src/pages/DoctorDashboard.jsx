
import { useCallback, useEffect, useState } from "react";
import {
  UserRound,
  Users,
  Clock,
  CheckCircle,
  SkipForward,
  PhoneCall,
  RefreshCw,
  LogOut,
  Pause,
  Play,
  Volume2,
  Activity,
  CalendarDays,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import socket from "../services/socket";

export default function DoctorDashboard() {
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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
    socket.on("queue:recall", fetchQueue);

    const interval = setInterval(fetchQueue, 30000);

    return () => {
      socket.off("queue:update", fetchQueue);
      socket.off("queue:recall", fetchQueue);
      clearInterval(interval);
    };
  }, [fetchQueue]);

  const appointments = data?.appointments || [];

  const currentPatient = appointments.find(
    (patient) => patient.status === "called"
  );

  const waitingPatients = appointments.filter(
    (patient) => patient.status === "waiting"
  );

  const isPaused = data?.summary?.isPaused || false;

  const runAction = async (action, message) => {
    try {
      setActionLoading(true);
      setError("");
      setSuccess("");

      await action();
      await fetchQueue();

      setSuccess(message);
    } catch (err) {
      setError(err.response?.data?.message || "Action failed");
    } finally {
      setActionLoading(false);
    }
  };

  const callNext = () =>
    runAction(
      () => api.patch("/queue/call-next"),
      "Next patient called successfully."
    );

  const updateStatus = (status) => {
    if (!currentPatient) return;

    runAction(
      () => api.patch(`/queue/${currentPatient._id}/status`, { status }),
      `Patient marked as ${status}.`
    );
  };

  const togglePause = () =>
    runAction(
      () => api.patch("/queue/pause", { paused: !isPaused }),
      isPaused ? "Queue resumed." : "Queue paused."
    );

  const recallPatient = () =>
    runAction(
      () => api.post("/queue/recall"),
      "Patient recalled successfully."
    );

  const logout = () => {
    localStorage.removeItem("mediqueue_token");
    localStorage.removeItem("mediqueue_user");
    localStorage.removeItem("user");
    navigate("/staff-login");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-blue-600 font-semibold">
        Loading Doctor Dashboard...
      </div>
    );
  }

  const stats = [
    {
      label: "Total",
      value: data?.summary?.total || 0,
      icon: Users,
      color: "bg-blue-50 text-blue-600",
    },
    {
      label: "Waiting",
      value: waitingPatients.length,
      icon: Clock,
      color: "bg-amber-50 text-amber-600",
    },
    {
      label: "Completed",
      value: data?.summary?.completed || 0,
      icon: CheckCircle,
      color: "bg-green-50 text-green-600",
    },
  ];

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
              <p className="text-xs text-slate-500">Doctor Panel</p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={fetchQueue}
              className="p-2.5 rounded-xl bg-slate-100 text-slate-700"
              aria-label="Refresh queue"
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
        {/* Welcome */}
        <div className="mb-6">
          <p className="text-blue-600 text-sm font-semibold">
            Doctor Workspace
          </p>

          <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900 mt-1">
            Dashboard
          </h2>

          <p className="text-sm text-slate-500 mt-1 flex items-center gap-2">
            <CalendarDays size={15} />
            Today's Patient Queue
          </p>
        </div>

        {/* Notifications */}
        {error && (
          <div className="mb-4 rounded-xl bg-red-50 border border-red-100 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-4 rounded-xl bg-green-50 border border-green-100 p-3 text-sm text-green-700">
            {success}
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-6">
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.label}
                className="bg-white rounded-2xl p-3 sm:p-5 border border-slate-100 shadow-sm"
              >
                <div className={`w-9 h-9 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center ${stat.color}`}>
                  <Icon size={20} />
                </div>

                <p className="text-xs sm:text-sm text-slate-500 mt-3">
                  {stat.label}
                </p>

                <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {stat.value}
                </h3>
              </div>
            );
          })}
        </div>

        {/* Current Patient */}
        <section className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden mb-6">
          <div className="bg-blue-600 text-white p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-100 text-sm">
                  CURRENT PATIENT
                </p>
                <h2 className="text-xl font-bold mt-1">
                  Currently Consulting
                </h2>
              </div>

              <UserRound size={30} />
            </div>
          </div>

          <div className="p-5 sm:p-7">
            {currentPatient ? (
              <>
                <div className="text-center">
                  <p className="text-xs font-semibold text-slate-400 tracking-widest">
                    TOKEN NUMBER
                  </p>

                  <h2 className="text-6xl sm:text-7xl font-black text-blue-600 mt-2">
                    {currentPatient.tokenLabel}
                  </h2>

                  <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mt-4">
                    {currentPatient.patientName}
                  </h3>

                  <p className="text-slate-500 text-sm mt-1">
                    {currentPatient.mobile}
                  </p>

                  <span className="inline-block bg-green-50 text-green-700 rounded-full px-4 py-1.5 text-xs font-bold mt-4">
                    Currently Serving
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-7">
                  <button
                    disabled={actionLoading}
                    onClick={() => updateStatus("completed")}
                    className="flex items-center justify-center gap-2 bg-green-600 text-white py-3.5 rounded-xl font-bold text-sm disabled:opacity-50"
                  >
                    <CheckCircle size={18} />
                    Complete
                  </button>

                  <button
                    disabled={actionLoading}
                    onClick={() => updateStatus("skipped")}
                    className="flex items-center justify-center gap-2 bg-orange-500 text-white py-3.5 rounded-xl font-bold text-sm disabled:opacity-50"
                  >
                    <SkipForward size={18} />
                    Skip
                  </button>
                </div>

                <button
                  disabled={actionLoading}
                  onClick={recallPatient}
                  className="w-full mt-3 flex items-center justify-center gap-2 border border-blue-200 text-blue-700 bg-blue-50 py-3 rounded-xl font-semibold text-sm disabled:opacity-50"
                >
                  <Volume2 size={18} />
                  Recall Patient
                </button>
              </>
            ) : (
              <div className="text-center py-8">
                <div className="bg-blue-50 text-blue-600 w-16 h-16 rounded-full mx-auto flex items-center justify-center">
                  <PhoneCall size={30} />
                </div>

                <h3 className="font-bold text-lg mt-4">
                  No Active Patient
                </h3>

                <p className="text-sm text-slate-500 mt-1">
                  Call the next patient from waiting queue.
                </p>
              </div>
            )}

            <button
              disabled={
                actionLoading ||
                !!currentPatient ||
                waitingPatients.length === 0 ||
                isPaused
              }
              onClick={callNext}
              className="w-full mt-5 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white py-4 rounded-xl font-bold"
            >
              <PhoneCall size={20} />
              {actionLoading ? "Please wait..." : "Call Next Patient"}
            </button>
          </div>
        </section>

        {/* Queue Control */}
        <section className="bg-white border border-slate-100 shadow-sm rounded-2xl p-4 mb-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-900">
                Queue Control
              </h3>

              <p className="text-xs text-slate-500 mt-1">
                {isPaused
                  ? "Queue is currently paused"
                  : "Queue is running normally"}
              </p>
            </div>

            <span className={`text-xs font-bold px-3 py-1.5 rounded-full ${isPaused ? "bg-red-50 text-red-600" : "bg-green-50 text-green-700"}`}>
              {isPaused ? "PAUSED" : "ACTIVE"}
            </span>
          </div>

          <button
            onClick={togglePause}
            disabled={actionLoading}
            className={`w-full mt-4 flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold text-sm disabled:opacity-50 ${
              isPaused
                ? "bg-green-600 text-white"
                : "bg-orange-50 text-orange-700"
            }`}
          >
            {isPaused ? <Play size={18} /> : <Pause size={18} />}
            {isPaused ? "Resume Queue" : "Pause Queue"}
          </button>
        </section>

        {/* Waiting Queue */}
        <section className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 sm:p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Waiting Queue
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Patients waiting for consultation
              </p>
            </div>

            <span className="bg-amber-50 text-amber-700 px-3 py-2 rounded-xl text-sm font-bold">
              {waitingPatients.length}
            </span>
          </div>

          <div className="space-y-3">
            {waitingPatients.map((patient, index) => (
              <div
                key={patient._id}
                className="flex items-center gap-3 p-3 sm:p-4 rounded-xl bg-slate-50 border border-slate-100"
              >
                <div className="w-11 h-11 shrink-0 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-extrabold text-sm">
                  {patient.tokenNumber}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="font-bold text-slate-900 truncate">
                    {patient.patientName}
                  </p>

                  <p className="text-xs text-slate-500 mt-1">
                    {patient.tokenLabel}
                  </p>
                </div>

                <span className="shrink-0 text-xs bg-amber-100 text-amber-700 px-2.5 py-1 rounded-full font-semibold">
                  Waiting
                </span>
              </div>
            ))}

            {waitingPatients.length === 0 && (
              <div className="text-center py-10 text-slate-400">
                <Users size={35} className="mx-auto mb-3 opacity-50" />
                <p className="text-sm">No patients waiting.</p>
              </div>
            )}
          </div>
        </section>

        <p className="text-center text-xs text-slate-400 mt-6">
          MediQueue • Doctor Panel
        </p>
      </main>
    </div>
  );
}
