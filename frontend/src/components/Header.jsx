import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";

export default function Header({ title, onMenuClick }) {
  const { admin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onMenuClick}
            className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            aria-label="Open menu"
          >
            <i className="bi bi-list text-xl"></i>
          </button>
          <h2 className="text-xl font-semibold text-slate-800">{title}</h2>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 bg-slate-100 rounded-lg px-3 py-2 w-56">
            <i className="bi bi-search text-slate-400 text-sm"></i>
            <input
              type="text"
              placeholder="Search…"
              className="bg-transparent text-sm outline-none w-full text-slate-700 placeholder:text-slate-400"
              disabled
            />
          </div>

          <div className="hidden md:flex items-center gap-2 text-sm text-slate-600">
            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-semibold text-xs">
              {(admin?.full_name || admin?.username || "A")
                .charAt(0)
                .toUpperCase()}
            </div>
            <span className="font-medium">{admin?.full_name || admin?.username}</span>
          </div>

          <button
            onClick={handleLogout}
            className="p-2 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600 transition-colors"
            title="Logout"
          >
            <i className="bi bi-box-arrow-right text-lg"></i>
          </button>
        </div>
      </div>
    </header>
  );
}