
import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  Search,
  Ticket,
  Clock,
  Users,
  RefreshCw,
  CheckCircle,
  Stethoscope,
  CalendarClock,
  Phone,
} from "lucide-react";
import api from "../services/api";

const MINUTES_PER_PATIENT = 5;

export default function QueueStatus() {
  const [searchParams, setSearchParams] = useSearchParams();
  const trackingId = searchParams.get("trackingId");

  const [form, setForm] = useState({ mobile: "" });
  const [appointment, setAppointment] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  // Fetch status using private tracking ID
  const fetchStatus = async (id, manual = false) => {
    if (!id) return;

    try {
      if (manual) setRefreshing(true);

      const response = await api.get(`/appointments/track/${id}`);

      setAppointment(response.data.appointment);
      setLastUpdated(new Date());
      setError("");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "स्टेटस लोड नहीं हो पाया। कृपया दोबारा कोशिश करें।"
      );
    } finally {
      setRefreshing(false);
    }
  };

  // Automatic refresh every 5 seconds
  useEffect(() => {
    if (!trackingId) {
      setAppointment(null);
      return;
    }

    fetchStatus(trackingId);

    const interval = setInterval(() => {
      fetchStatus(trackingId);
    }, 5000);

    return () => clearInterval(interval);
  }, [trackingId]);

  // Check status using mobile number only
  const handleLookup = async (e) => {
    e.preventDefault();
    setError("");

    const cleanMobile = form.mobile.trim();

    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      setError("कृपया सही 10 अंकों का मोबाइल नंबर दर्ज करें।");
      return;
    }

    try {
      setLoading(true);

      const response = await api.post(
        "/appointments/check-status",
        {
          mobile: cleanMobile,
        }
      );

      const result = response.data.appointment;

      if (!result?.trackingId) {
        throw new Error("ट्रैकिंग जानकारी नहीं मिली।");
      }

      localStorage.setItem(
        "mediqueue_tracking_id",
        result.trackingId
      );

      setAppointment(result);
      setLastUpdated(new Date());
      setSearchParams({ trackingId: result.trackingId });
      setError("");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "इस मोबाइल नंबर से आज की बुकिंग नहीं मिली।"
      );
    } finally {
      setLoading(false);
    }
  };

  // Status in Hindi
  const getStatus = (status) => {
    const statuses = {
      waiting: {
        label: "कतार में प्रतीक्षा कर रहे हैं",
        message: "कृपया अपनी बारी आने तक प्रतीक्षा करें।",
        color: "bg-amber-50 text-amber-700 border-amber-200",
      },
      called: {
        label: "आपकी बारी है!",
        message: "कृपया अभी डॉक्टर के पास पहुँचें।",
        color: "bg-green-50 text-green-700 border-green-200",
      },
      completed: {
        label: "जांच पूरी हो गई",
        message: "आपकी डॉक्टर से जांच पूरी हो चुकी है।",
        color: "bg-blue-50 text-blue-700 border-blue-200",
      },
      skipped: {
        label: "आपका नंबर आगे बढ़ गया है",
        message: "कृपया रिसेप्शन पर संपर्क करें।",
        color: "bg-orange-50 text-orange-700 border-orange-200",
      },
      cancelled: {
        label: "बुकिंग रद्द हो गई",
        message: "इस बुकिंग को रद्द कर दिया गया है।",
        color: "bg-red-50 text-red-700 border-red-200",
      },
      no_show: {
        label: "आप उपस्थित नहीं थे",
        message: "कृपया रिसेप्शन से संपर्क करें।",
        color: "bg-red-50 text-red-700 border-red-200",
      },
    };

    return statuses[status] || {
      label: "स्थिति उपलब्ध नहीं है",
      message: "कृपया रिसेप्शन से संपर्क करें।",
      color: "bg-slate-50 text-slate-700 border-slate-200",
    };
  };

  // Waiting time: 5 minutes per patient ahead
  const getWaitingMinutes = () => {
    if (!appointment || appointment.status !== "waiting") {
      return 0;
    }

    const ahead = Number(appointment.patientsAhead);

    if (!Number.isFinite(ahead) || ahead < 0) {
      return null;
    }

    return ahead * MINUTES_PER_PATIENT;
  };

  // Convert waiting minutes into Hindi text
  const getWaitingText = (minutes) => {
    if (minutes === null) {
      return "समय की गणना उपलब्ध नहीं है";
    }

    if (minutes === 0) {
      return "आपकी बारी अगली है";
    }

    if (minutes < 60) {
      return `लगभग ${minutes} मिनट बाकी`;
    }

    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    if (remainingMinutes === 0) {
      return `लगभग ${hours} घंटे बाकी`;
    }

    return `लगभग ${hours} घंटे ${remainingMinutes} मिनट बाकी`;
  };

  // Estimated clock time in Indian format
  const getEstimatedClockTime = (minutes) => {
    if (minutes === null || minutes === undefined) {
      return "--";
    }

    const estimatedDate = new Date(
      Date.now() + minutes * 60 * 1000
    );

    return estimatedDate.toLocaleTimeString("hi-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  const waitingMinutes = getWaitingMinutes();

  const statusInfo = appointment
    ? getStatus(appointment.status)
    : null;

  const resetLookup = () => {
    setSearchParams({});
    setAppointment(null);
    setForm({ mobile: "" });
    setError("");
    setLastUpdated(null);
    localStorage.removeItem("mediqueue_tracking_id");
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-6 sm:py-10">
      <div className="max-w-md mx-auto">

        <Link
          to="/"
          className="inline-flex items-center gap-2 text-slate-600 hover:text-blue-600 mb-6 font-medium"
        >
          <ArrowLeft size={18} />
          होम पेज पर जाएँ
        </Link>

        {!trackingId ? (
          <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">

            <div className="bg-blue-50 text-blue-600 w-14 h-14 rounded-2xl flex items-center justify-center mb-5">
              <Search size={28} />
            </div>

            <h1 className="text-2xl font-extrabold text-slate-900">
              अपना टोकन स्टेटस देखें
            </h1>

            <p className="text-sm text-slate-500 mt-2">
              अपना रजिस्टर्ड मोबाइल नंबर दर्ज करके आज की बुकिंग का स्टेटस देखें।
            </p>

            <form
              onSubmit={handleLookup}
              className="space-y-4 mt-7"
            >
              <div>
                <label className="block text-sm font-semibold mb-2 text-slate-700">
                  मोबाइल नंबर
                </label>

                <div className="relative">
                  <Phone
                    size={19}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    maxLength={10}
                    value={form.mobile}
                    onChange={(e) =>
                      setForm({
                        mobile: e.target.value
                          .replace(/\D/g, "")
                          .slice(0, 10),
                      })
                    }
                    placeholder="10 अंकों का मोबाइल नंबर"
                    className="w-full border border-slate-200 rounded-xl py-3 pl-10 pr-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    required
                  />
                </div>

                <p className="text-xs text-slate-400 mt-2">
                  बुकिंग के समय दिया गया मोबाइल नंबर ही दर्ज करें।
                </p>
              </div>

              {error && (
                <p className="bg-red-50 text-red-600 p-3 rounded-xl text-sm">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl disabled:opacity-60 transition"
              >
                {loading
                  ? "स्टेटस चेक हो रहा है..."
                  : "मेरा स्टेटस देखें"}
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-4">

            {/* Token Information */}
            <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm">

              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-500">
                  आपका टोकन नंबर
                </span>

                <Ticket className="text-blue-600" size={24} />
              </div>

              <h1 className="text-5xl font-extrabold text-blue-600 mt-4">
                {appointment?.tokenLabel || "..."}
              </h1>

              <p className="mt-4 text-sm text-slate-600">
                मरीज का नाम:{" "}
                <span className="font-bold text-slate-900">
                  {appointment?.patientName || "..."}
                </span>
              </p>

              {statusInfo && (
                <div
                  className={`mt-4 border inline-flex px-4 py-2 rounded-full text-sm font-bold ${statusInfo.color}`}
                >
                  {statusInfo.label}
                </div>
              )}

              {statusInfo && (
                <p className="text-sm text-slate-600 mt-3">
                  {statusInfo.message}
                </p>
              )}
            </div>

            {/* Estimated Waiting Time */}
            {appointment?.status === "waiting" && (
              <div className="bg-blue-600 text-white rounded-3xl p-5 shadow-sm">

                <div className="flex items-center gap-2 text-blue-100">
                  <Clock size={20} />

                  <span className="font-semibold text-sm">
                    आपकी बारी आने का अनुमानित समय
                  </span>
                </div>

                <h2 className="text-3xl font-extrabold mt-3">
                  {getWaitingText(waitingMinutes)}
                </h2>

                <div className="mt-4 pt-4 border-t border-blue-400/50 flex items-center justify-between gap-3">

                  <div>
                    <p className="text-xs text-blue-100">
                      अनुमानित समय
                    </p>

                    <p className="text-xl font-bold mt-1">
                      {getEstimatedClockTime(waitingMinutes)}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-xs text-blue-100">
                      प्रति मरीज
                    </p>

                    <p className="text-xl font-bold mt-1">
                      5 मिनट
                    </p>
                  </div>

                </div>
              </div>
            )}

            {/* Patient Called */}
            {appointment?.status === "called" && (
              <div className="bg-green-600 text-white rounded-3xl p-5">

                <div className="flex items-center gap-3">
                  <Stethoscope size={30} />

                  <div>
                    <h2 className="text-xl font-extrabold">
                      अब आपकी बारी है!
                    </h2>

                    <p className="text-sm text-green-100 mt-1">
                      कृपया डॉक्टर के पास पहुँचें।
                    </p>
                  </div>
                </div>

              </div>
            )}

            {/* Queue Information */}
            <div className="grid grid-cols-2 gap-3">

              <div className="bg-white p-4 rounded-2xl border border-slate-100">
                <Users className="text-blue-600 mb-2" size={23} />

                <p className="text-2xl font-extrabold text-slate-900">
                  {appointment?.patientsAhead ?? "--"}
                </p>

                <p className="text-xs text-slate-500 mt-1">
                  आपसे आगे मरीज
                </p>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-100">
                <CalendarClock className="text-blue-600 mb-2" size={23} />

                <p className="text-2xl font-extrabold text-slate-900">
                  {appointment?.totalBooked ?? "--"}
                </p>

                <p className="text-xs text-slate-500 mt-1">
                  आज कुल बुकिंग
                </p>
              </div>

            </div>

            {/* Currently Serving */}
            <div className="bg-white rounded-2xl border border-slate-100 p-5">

              <div className="flex items-center gap-2 text-slate-500">
                <Stethoscope size={18} />

                <p className="text-sm font-semibold">
                  अभी किसका नंबर चल रहा है?
                </p>
              </div>

              <h2 className="text-2xl font-extrabold text-slate-900 mt-2">
                {appointment?.currentServing?.tokenLabel ||
                  "अभी कोई मरीज नहीं"}
              </h2>

              <p className="text-xs text-slate-500 mt-2">
                डॉक्टर द्वारा बुलाया गया वर्तमान टोकन
              </p>

            </div>

            {/* Completed */}
            {appointment?.status === "completed" && (
              <div className="bg-green-50 border border-green-100 p-4 rounded-2xl flex items-center gap-3">
                <CheckCircle className="text-green-600" size={28} />

                <p className="text-sm font-semibold text-green-800">
                  आपकी जांच सफलतापूर्वक पूरी हो गई है।
                </p>
              </div>
            )}

            {/* Error */}
            {error && (
              <p className="bg-red-50 text-red-600 p-3 rounded-xl text-sm">
                {error}
              </p>
            )}

            {/* Last Updated and Refresh */}
            <div className="flex justify-between items-center text-xs text-slate-400 gap-2">

              <span>
                {lastUpdated
                  ? `आखिरी अपडेट: ${lastUpdated.toLocaleTimeString("hi-IN", {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    })}`
                  : "स्टेटस लोड हो रहा है..."}
              </span>

              <button
                type="button"
                disabled={refreshing}
                onClick={() => fetchStatus(trackingId, true)}
                className="flex items-center gap-1 text-blue-600 font-semibold disabled:opacity-50"
              >
                <RefreshCw
                  size={14}
                  className={refreshing ? "animate-spin" : ""}
                />

                {refreshing ? "अपडेट हो रहा है..." : "अभी अपडेट करें"}
              </button>

            </div>

            {/* Search Another Booking */}
            <button
              type="button"
              onClick={resetLookup}
              className="w-full border border-slate-200 bg-white py-3 rounded-xl text-slate-700 font-semibold hover:bg-slate-50 transition"
            >
              दूसरी बुकिंग का स्टेटस देखें
            </button>

          </div>
        )}
      </div>
    </div>
  );
}
