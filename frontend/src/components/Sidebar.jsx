import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const navItems = [
  { to: "/", icon: "bi-grid-1x2", label: "Dashboard", end: true },
  { to: "/students", icon: "bi-people", label: "Students" },
  // Face registration is per-student: this route redirects to /students
  // so the admin can pick a student and open Register Face from there.
  {
    to: "/face-registration",
    icon: "bi-person-bounding-box",
    label: "Face Registration",
  },
  { to: "/face-recognition", icon: "bi-camera-video", label: "Face Recognition" },
  { to: "/attendance", icon: "bi-calendar-check", label: "Attendance" },
  { to: "/attendance-history", icon: "bi-clock-history", label: "Attendance History" },
  { to: "/reports", icon: "bi-file-earmark-bar-graph", label: "Reports" },
  { to: "/settings", icon: "bi-gear", label: "Settings" },
];

export default function Sidebar({ open, onClose }) {
  const { logout, admin } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`
          fixed top-0 left-0 z-50 h-full w-64 bg-slate-900 text-white
          transform transition-transform duration-300 ease-in-out
          lg:translate-x-0 lg:static lg:z-auto
          ${open ? "translate-x-0" : "-translate-x-full"}
          flex flex-col
        `}
      >
        <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-700">
          <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center">
            <i className="bi bi-camera-reels text-lg"></i>
          </div>
          <div>
            <h1 className="font-bold text-lg leading-tight">FaceTrack</h1>
            <p className="text-xs text-slate-400">Attendance System</p>
          </div>
          <button
            onClick={onClose}
            className="ml-auto lg:hidden text-slate-400 hover:text-white"
          >
            <i className="bi bi-x-lg"></i>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-blue-600 text-white"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`
              }
            >
              <i className={`bi ${item.icon} text-base`}></i>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-700 p-4">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-full bg-slate-700 flex items-center justify-center">
              <i className="bi bi-person-fill text-slate-300"></i>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">
                {admin?.full_name || admin?.username || "Admin"}
              </p>
              <p className="text-xs text-slate-400 truncate">
                {admin?.email || ""}
              </p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 hover:text-white rounded-lg transition-colors"
          >
            <i className="bi bi-box-arrow-right"></i>
            Logout
          </button>
        </div>
      </aside>
    </>
  );
}