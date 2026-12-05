import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import Header from "./Header";

const pageTitles = {
  "/": "Dashboard",
  "/students": "Students",
  "/face-registration": "Face Registration",
  "/face-recognition": "Face Recognition",
  "/attendance-sessions": "Attendance Sessions",
  "/take-attendance": "Take Attendance",
  "/attendance-records": "Attendance Records",
  "/attendance-reports": "Attendance Reports",
};

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  let title = "FaceTrack";
  for (const [path, t] of Object.entries(pageTitles)) {
    if (path === "/" ? location.pathname === "/" : location.pathname.startsWith(path)) {
      title = t;
      break;
    }
  }

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header title={title} onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}