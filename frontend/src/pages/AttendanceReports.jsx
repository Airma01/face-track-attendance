import { useEffect, useState, useCallback } from "react";
import API from "../config/API";
import StatCard from "../components/StatCard";

const STATUS_STYLES = {
  scheduled: "bg-blue-100 text-blue-700",
  active: "bg-emerald-100 text-emerald-700",
  completed: "bg-slate-100 text-slate-600",
  cancelled: "bg-red-100 text-red-700",
};

export default function AttendanceReports() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [department, setDepartment] = useState("");

  const loadSummary = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const params = {};
      if (dateFilter) params.session_date = dateFilter;
      if (department.trim()) params.department = department.trim();

      const res = await API.get("/attendance/reports/summary", { params });
      setSummary(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load reports");
    } finally {
      setLoading(false);
    }
  }, [dateFilter, department]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const sessions = summary?.sessions || [];
  const pctList = sessions.filter((s) => s.attendance_percentage != null);
  const avgPct =
    pctList.length > 0
      ? (
          pctList.reduce((acc, s) => acc + (s.attendance_percentage || 0), 0) /
          pctList.length
        ).toFixed(1)
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-800">Attendance Reports</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Summary statistics and session performance
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="text"
            placeholder="Department filter…"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            onClick={() => {
              setDateFilter("");
              setDepartment("");
            }}
            className="px-3 py-2 text-sm text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
          >
            Clear
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-4 py-3">
          <i className="bi bi-exclamation-circle"></i>
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Students"
          value={summary?.total_students ?? "—"}
          icon="bi-people"
          color="blue"
          loading={loading}
        />
        <StatCard
          title="Active Sessions"
          value={summary?.active_sessions ?? "—"}
          icon="bi-broadcast"
          color="green"
          loading={loading}
        />
        <StatCard
          title="Present Today"
          value={summary?.total_present_today ?? "—"}
          icon="bi-person-check"
          color="purple"
          loading={loading}
        />
        <StatCard
          title="Total Sessions"
          value={summary?.total_sessions ?? "—"}
          icon="bi-calendar-check"
          color="amber"
          loading={loading}
        />
      </div>

      {avgPct != null && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <i className="bi bi-percent text-xl"></i>
            </div>
            <div>
              <p className="text-sm text-slate-500">Average attendance rate (filtered sessions)</p>
              <p className="text-2xl font-bold text-slate-800">{avgPct}%</p>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">
            Session Breakdown
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-600">
                <th className="px-4 py-3 font-medium">Session</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium hidden md:table-cell">Department</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-center">Present</th>
                <th className="px-4 py-3 font-medium text-center">Eligible</th>
                <th className="px-4 py-3 font-medium text-right">Attendance %</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-slate-100">
                    {Array.from({ length: 7 }).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 bg-slate-100 rounded animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : sessions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    <i className="bi bi-bar-chart text-3xl block mb-2 text-slate-300"></i>
                    No session data available
                  </td>
                </tr>
              ) : (
                sessions.map((s) => (
                  <tr key={s.session_id} className="border-b border-slate-100 hover:bg-slate-50/50">
                    <td className="px-4 py-3 font-medium text-slate-800">{s.title}</td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {s.session_date}
                    </td>
                    <td className="px-4 py-3 text-slate-600 hidden md:table-cell">
                      {s.department || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                          STATUS_STYLES[s.status] || "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center font-medium text-slate-700">
                      {s.present_count}
                    </td>
                    <td className="px-4 py-3 text-center text-slate-600">
                      {s.total_eligible ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {s.attendance_percentage != null ? (
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden hidden sm:block">
                            <div
                              className={`h-full rounded-full ${
                                s.attendance_percentage >= 80
                                  ? "bg-emerald-500"
                                  : s.attendance_percentage >= 50
                                  ? "bg-amber-500"
                                  : "bg-red-500"
                              }`}
                              style={{ width: `${Math.min(100, s.attendance_percentage)}%` }}
                            />
                          </div>
                          <span className="font-medium text-slate-700">
                            {s.attendance_percentage}%
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
