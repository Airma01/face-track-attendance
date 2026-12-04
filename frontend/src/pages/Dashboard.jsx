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
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setError("");
        const res = await API.get("/students/", {
          params: { skip: 0, limit: 100 },
        });
        if (cancelled) return;

        const items = res.data.items || [];
        const total = res.data.total || items.length;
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
          title="Active Students"
          value={stats.active}
          icon="bi-person-check"
          color="green"
          loading={loading}
        />
        <StatCard
          title="Inactive Students"
          value={stats.inactive}
          icon="bi-person-x"
          color="amber"
          loading={loading}
        />
        <StatCard
          title="Departments"
          value={Object.keys(stats.departments).length}
          icon="bi-building"
          color="purple"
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
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors text-sm font-medium"
              >
                <i className="bi bi-person-plus"></i>
                Manage Students
              </Link>
              <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-slate-50 text-slate-400 text-sm cursor-not-allowed">
                <i className="bi bi-camera-video"></i>
                Face Recognition (coming soon)
              </div>
              <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-slate-50 text-slate-400 text-sm cursor-not-allowed">
                <i className="bi bi-file-earmark-bar-graph"></i>
                Reports (coming soon)
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}