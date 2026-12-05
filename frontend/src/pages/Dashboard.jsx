import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import API from "../config/API";
import StatCard from "../components/StatCard";

export default function Dashboard() {
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    inactive: 0,
    departments: {},
  });
  const [attStats, setAttStats] = useState({
    total_sessions: 0,
    active_sessions: 0,
    total_present_today: 0,
    total_students: 0,
  });
  const [recent, setRecent] = useState([]);
  const [recentSessions, setRecentSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setError("");

        const [studentsRes, summaryRes, sessionsRes] = await Promise.all([
          API.get("/students/", { params: { skip: 0, limit: 100 } }),
          API.get("/attendance/reports/summary").catch(() => null),
          API.get("/attendance/sessions", {
            params: { skip: 0, limit: 5 },
          }).catch(() => null),
        ]);

        if (cancelled) return;

        const items = studentsRes.data.items || [];
        const total = studentsRes.data.total || items.length;
        const active = items.filter((s) => s.is_active).length;
        const inactive = total - active;

        const departments = {};
        items.forEach((s) => {
          const d = s.department || "Unknown";
          departments[d] = (departments[d] || 0) + 1;
        });

        const sorted = [...items].sort(
          (a, b) => new Date(b.created_at) - new Date(a.created_at)
        );

        setStats({ total, active, inactive, departments });
        setRecent(sorted.slice(0, 5));

        if (summaryRes?.data) {
          setAttStats(summaryRes.data);
        }
        if (sessionsRes?.data) {
          setRecentSessions(sessionsRes.data.items || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.detail || "Failed to load dashboard data"
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const deptEntries = Object.entries(stats.departments).sort(
    (a, b) => b[1] - a[1]
  );

  const STATUS_STYLES = {
    scheduled: "bg-blue-100 text-blue-700",
    active: "bg-emerald-100 text-emerald-700",
    completed: "bg-slate-100 text-slate-600",
    cancelled: "bg-red-100 text-red-700",
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Students"
          value={stats.total}
          icon="bi-people"
          color="blue"
          loading={loading}
        />
        <StatCard
          title="Active Sessions"
          value={attStats.active_sessions}
          icon="bi-broadcast"
          color="green"
          loading={loading}
        />
        <StatCard
          title="Present Today"
          value={attStats.total_present_today}
          icon="bi-person-check"
          color="purple"
          loading={loading}
        />
        <StatCard
          title="Total Sessions"
          value={attStats.total_sessions}
          icon="bi-calendar-check"
          color="amber"
          loading={loading}
        />
      </div>

      {error && (
        <div className="bg-red-50 text-red-700 px-4 py-3 rounded-lg text-sm flex items-center gap-2">
          <i className="bi bi-exclamation-circle"></i>
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-800">Recently Registered</h3>
            <Link
              to="/students"
              className="text-sm text-blue-600 hover:text-blue-700 font-medium"
            >
              View all
            </Link>
          </div>
          <div className="p-5">
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : recent.length === 0 ? (
              <div className="text-center py-10 text-slate-500">
                <i className="bi bi-people text-3xl mb-2 block"></i>
                <p>No students registered yet</p>
                <Link
                  to="/students"
                  className="inline-block mt-3 text-sm text-blue-600 hover:underline"
                >
                  Add your first student
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-slate-500 border-b border-slate-100">
                      <th className="pb-2 font-medium">Student ID</th>
                      <th className="pb-2 font-medium">Name</th>
                      <th className="pb-2 font-medium">Department</th>
                      <th className="pb-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recent.map((s) => (
                      <tr key={s.id} className="border-b border-slate-50 last:border-0">
                        <td className="py-3 font-medium text-slate-700">
                          {s.student_id}
                        </td>
                        <td className="py-3 text-slate-700">
                          {s.first_name} {s.last_name}
                        </td>
                        <td className="py-3 text-slate-600">{s.department}</td>
                        <td className="py-3">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                              s.is_active
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {s.is_active ? "Active" : "Inactive"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-slate-800">Departments</h3>
            </div>
            <div className="p-5">
              {loading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-8 bg-slate-100 rounded animate-pulse" />
                  ))}
                </div>
              ) : deptEntries.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">No data</p>
              ) : (
                <ul className="space-y-2">
                  {deptEntries.slice(0, 6).map(([name, count]) => (
                    <li
                      key={name}
                      className="flex items-center justify-between text-sm"
                    >
                      <span className="text-slate-700 truncate pr-2">{name}</span>
                      <span className="font-semibold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                        {count}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <h3 className="font-semibold text-slate-800 mb-4">Quick Actions</h3>
            <div className="space-y-2">
              <Link
                to="/students"
                className="flex items-center gap-3 px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
              >
                <i className="bi bi-person-plus text-blue-600"></i>
                Manage Students
              </Link>
              <Link
                to="/attendance-sessions"
                className="flex items-center gap-3 px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
              >
                <i className="bi bi-calendar-plus text-emerald-600"></i>
                Attendance Sessions
              </Link>
              <Link
                to="/face-recognition"
                className="flex items-center gap-3 px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
              >
                <i className="bi bi-camera-video text-purple-600"></i>
                Face Recognition
              </Link>
              <Link
                to="/attendance-reports"
                className="flex items-center gap-3 px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
              >
                <i className="bi bi-bar-chart text-amber-600"></i>
                View Reports
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Recent sessions */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-800">Recent Sessions</h3>
          <Link
            to="/attendance-sessions"
            className="text-sm text-blue-600 hover:text-blue-700 font-medium"
          >
            View all
          </Link>
        </div>
        <div className="p-5">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : recentSessions.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <i className="bi bi-calendar-x text-3xl mb-2 block"></i>
              <p className="text-sm">No attendance sessions yet</p>
              <Link
                to="/attendance-sessions"
                className="inline-block mt-2 text-sm text-blue-600 hover:underline"
              >
                Create a session
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-slate-500 border-b border-slate-100">
                    <th className="pb-2 font-medium">Title</th>
                    <th className="pb-2 font-medium">Date</th>
                    <th className="pb-2 font-medium">Status</th>
                    <th className="pb-2 font-medium text-center">Present</th>
                    <th className="pb-2 font-medium"></th>
                  </tr>
                </thead>
                <tbody>
                  {recentSessions.map((s) => (
                    <tr key={s.id} className="border-b border-slate-50 last:border-0">
                      <td className="py-3 font-medium text-slate-700">{s.title}</td>
                      <td className="py-3 text-slate-600">{s.session_date}</td>
                      <td className="py-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                            STATUS_STYLES[s.status] || "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="py-3 text-center text-slate-700">
                        {s.record_count ?? 0}
                      </td>
                      <td className="py-3 text-right">
                        {s.status === "active" && (
                          <Link
                            to={`/take-attendance/${s.id}`}
                            className="text-sm text-emerald-600 hover:underline"
                          >
                            Take attendance
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
