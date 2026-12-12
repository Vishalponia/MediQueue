
import { Link } from "react-router-dom";
import { Ticket, Search, HeartPulse, Clock, ShieldCheck } from "lucide-react";

export default function Home() {
  return (
    <div className="min-h-screen bg-slate-50">
      <main className="max-w-lg mx-auto px-5 pt-12 pb-10">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 bg-blue-50 text-blue-700 px-4 py-2 rounded-full text-sm font-semibold mb-5">
            <HeartPulse size={16} />
            Welcome to MediQueue
          </div>

          <h2 className="text-3xl font-extrabold text-slate-900 leading-tight">
            Doctor ki queue ab
            <span className="text-blue-600"> hogi aasan!</span>
          </h2>

          <p className="text-slate-500 mt-3 leading-6">
            अब clinic में लंबी लाइन में इंतजार करने की जरूरत नहीं।
            अपना token book करें और घर बैठे status देखें।
          </p>
        </div>

        <div className="space-y-4">
          <Link
            to="/book-token"
            className="flex items-center gap-4 bg-blue-600 hover:bg-blue-700 text-white p-5 rounded-2xl shadow-lg shadow-blue-100 transition"
          >
            <div className="bg-white/15 p-3 rounded-xl">
              <Ticket size={30} />
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-bold">मेरा Token Book करें</h3>
              <p className="text-sm text-blue-100 mt-1">
                Book your appointment token
              </p>
            </div>
            <span className="text-2xl">→</span>
          </Link>

          <Link
            to="/queue-status"
            className="flex items-center gap-4 bg-white border border-slate-200 hover:border-blue-300 p-5 rounded-2xl shadow-sm transition"
          >
            <div className="bg-blue-50 text-blue-600 p-3 rounded-xl">
              <Search size={30} />
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-bold text-slate-900">
                मेरा Status देखें
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                Check your token and waiting status
              </p>
            </div>
            <span className="text-2xl text-blue-600">→</span>
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-8">
          <div className="bg-white border border-slate-100 rounded-xl p-4">
            <Clock className="text-blue-600 mb-2" size={22} />
            <p className="text-sm font-bold text-slate-800">Live Updates</p>
            <p className="text-xs text-slate-500 mt-1">Queue status online</p>
          </div>

          <div className="bg-white border border-slate-100 rounded-xl p-4">
            <ShieldCheck className="text-green-600 mb-2" size={22} />
            <p className="text-sm font-bold text-slate-800">Easy Booking</p>
            <p className="text-xs text-slate-500 mt-1">No patient login needed</p>
          </div>
        </div>

        <p className="text-center text-sm text-slate-500 mt-10">
          Receptionist or Doctor?{" "}
          <Link to="/staff-login" className="text-blue-600 font-semibold">
            Staff Login
          </Link>
        </p>
      </main>

      <footer className="text-center text-xs text-slate-400 py-5">
        © {new Date().getFullYear()} MediQueue. All rights reserved.
      </footer>
    </div>
  );
}
