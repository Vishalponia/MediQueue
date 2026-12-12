
import { Link, useNavigate } from "react-router-dom";
import { Activity, Menu, X, LogOut, LayoutDashboard } from "lucide-react";
import { useState } from "react";

export default function Navbar() {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const token = localStorage.getItem("mediqueue_token");
  const storedUser =
    localStorage.getItem("mediqueue_user") ||
    localStorage.getItem("user");

  let user = null;

  try {
    user = storedUser ? JSON.parse(storedUser) : null;
  } catch {
    user = null;
  }

  const dashboardPath =
    user?.role === "doctor" || user?.role === "admin"
      ? "/doctor-dashboard"
      : "/receptionist-dashboard";

  const logout = () => {
    localStorage.removeItem("mediqueue_token");
    localStorage.removeItem("mediqueue_user");
    localStorage.removeItem("user");
    setMenuOpen(false);
    navigate("/staff-login");
  };

  const closeMenu = () => setMenuOpen(false);

  return (
    <nav className="bg-white border-b border-slate-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4">
        <div className="h-16 flex items-center justify-between">

          <Link to="/" onClick={closeMenu} className="flex items-center gap-2">
            <div className="bg-blue-600 text-white p-2 rounded-xl">
              <Activity size={22} />
            </div>
            <span className="text-xl font-extrabold text-slate-900">
              Medi<span className="text-blue-600">Queue</span>
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-6">
            <Link to="/" className="text-slate-600 hover:text-blue-600">
              Home
            </Link>

            <Link to="/book-token" className="text-slate-600 hover:text-blue-600">
              Book Token
            </Link>

            {token && user ? (
              <>
                <Link
                  to={dashboardPath}
                  className="flex items-center gap-2 text-blue-600 font-semibold"
                >
                  <LayoutDashboard size={18} />
                  Dashboard
                </Link>

                <button
                  onClick={logout}
                  className="flex items-center gap-2 bg-red-50 text-red-600 px-4 py-2 rounded-xl"
                >
                  <LogOut size={17} /> Logout
                </button>
              </>
            ) : (
              <Link
                to="/staff-login"
                className="bg-blue-600 text-white px-5 py-2 rounded-xl hover:bg-blue-700"
              >
                Staff Login
              </Link>
            )}
          </div>

          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="md:hidden p-2 text-slate-700"
            aria-label="Toggle navigation"
          >
            {menuOpen ? <X size={25} /> : <Menu size={25} />}
          </button>
        </div>

        {menuOpen && (
          <div className="md:hidden border-t border-slate-100 py-4 space-y-3">
            <Link
              to="/"
              onClick={closeMenu}
              className="block py-2 text-slate-700"
            >
              Home
            </Link>

            <Link
              to="/book-token"
              onClick={closeMenu}
              className="block py-2 text-slate-700"
            >
              Book Token
            </Link>

            {token && user ? (
              <>
                <Link
                  to={dashboardPath}
                  onClick={closeMenu}
                  className="block py-2 text-blue-600 font-semibold"
                >
                  Dashboard
                </Link>

                <button
                  onClick={logout}
                  className="text-red-600 flex items-center gap-2 py-2"
                >
                  <LogOut size={17} /> Logout
                </button>
              </>
            ) : (
              <Link
                to="/staff-login"
                onClick={closeMenu}
                className="block bg-blue-600 text-white text-center py-3 rounded-xl"
              >
                Staff Login
              </Link>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}
