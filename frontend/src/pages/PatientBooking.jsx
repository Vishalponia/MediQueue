
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Ticket, User, Phone } from "lucide-react";
import api from "../services/api";

export default function PatientBooking() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    patientName: "",
    mobile: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.patientName.trim()) {
      return setError("Please enter patient name.");
    }

    if (!/^[6-9]\d{9}$/.test(form.mobile)) {
      return setError("Enter a valid 10-digit mobile number.");
    }

    try {
      setLoading(true);

      const response = await api.post("/appointments/book", {
        patientName: form.patientName.trim(),
        mobile: form.mobile,
      });

      const appointment = response.data.appointment;

      localStorage.setItem(
        "mediqueue_tracking_id",
        appointment.trackingId
      );

      navigate(
        `/queue-status?trackingId=${appointment.trackingId}`,
        {
          state: {
            alreadyBooked: response.data.alreadyBooked || false,
          },
        }
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "Booking failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-6">
      <div className="max-w-md mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-slate-600 mb-8"
        >
          <ArrowLeft size={18} /> Back to Home
        </Link>

        <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6">
          <div className="bg-blue-50 text-blue-600 w-14 h-14 rounded-2xl flex items-center justify-center mb-5">
            <Ticket size={30} />
          </div>

          <h1 className="text-2xl font-extrabold text-slate-900">
            Book Your Token
          </h1>
          <p className="text-slate-500 text-sm mt-2">
            अपना नाम और मोबाइल नंबर भरें।
            No account or password required.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5 mt-7">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Patient Name / मरीज का नाम
              </label>
              <div className="relative">
                <User
                  size={18}
                  className="absolute left-3 top-3.5 text-slate-400"
                />
                <input
                  name="patientName"
                  value={form.patientName}
                  onChange={handleChange}
                  placeholder="Enter full name"
                  className="w-full border border-slate-200 rounded-xl py-3 pl-10 pr-3 outline-none focus:border-blue-500"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Mobile Number / मोबाइल नंबर
              </label>
              <div className="relative">
                <Phone
                  size={18}
                  className="absolute left-3 top-3.5 text-slate-400"
                />
                <input
                  name="mobile"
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

            {error && (
              <p className="bg-red-50 text-red-600 p-3 rounded-xl text-sm">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold py-3.5 rounded-xl transition"
            >
              {loading ? "Please wait..." : "Book My Token"}
            </button>
          </form>

          <p className="text-center text-sm text-slate-500 mt-6">
            Already booked?{" "}
            <Link to="/queue-status" className="text-blue-600 font-semibold">
              Check My Status
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
