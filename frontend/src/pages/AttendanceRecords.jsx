import { useEffect, useState, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import API from "../config/API";

export default function AttendanceRecords() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [records, setRecords] = useState([]);
  const [total, setTotal] = useState(0);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [sessionId, setSessionId] = useState(searchParams.get("session_id") || "");
  const [dateFilter, setDateFilter] = useState(searchParams.get("date") || "");
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "");
  const [skip, setSkip] = useState(0);
  const limit = 25;

  useEffect(() => {
    API.get("/attendance/sessions", { params: { skip: 0, limit: 100 } })
      .then((res) => setSessions(res.data.items || []))
      .catch(() => {});
  }, []);

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const params = { skip, limit };
      if (sessionId) params.session_id = Number(sessionId);
      if (dateFilter) params.session_date = dateFilter;
      if (statusFilter) params.status = statusFilter;
      if (search.trim()) params.search = search.trim();

      const res = await API.get("/attendance/records", { params });
      setRecords(res.data.items || []);
      setTotal(res.data.total || 0);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load attendance records");
    } finally {
      setLoading(false);
    }
  }, [skip, sessionId, dateFilter, statusFilter, search]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const applyFilters = () => {
    const params = {};
    if (search.trim()) params.search = search.trim();
    if (sessionId) params.session_id = sessionId;
    if (dateFilter) params.date = dateFilter;
    if (statusFilter) params.status = statusFilter;
    setSearchParams(params);
    setSkip(0);
  };

  const clearFilters = () => {
    setSearch("");
    setSessionId("");
    setDateFilter("");
    setStatusFilter("");
    setSearchParams({});
    setSkip(0);
  };

  const pageCount = Math.ceil(total / limit) || 1;
  const currentPage = Math.floor(skip / limit) + 1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-800">Attendance Records</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          View and filter recorded attendance
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-1">
            <i className="bi bi-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i>
            <input
              type="text"
              placeholder="Student ID or name…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && applyFilters()}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <select
            value={sessionId}
            onChange={(e) => setSessionId(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All sessions</option>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} ({s.session_date})
              </option>
            ))}
          </select>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All statuses</option>
            <option value="present">Present</option>
            <option value="late">Late</option>
            <option value="absent">Absent</option>
          </select>
          <div className="flex gap-2">
            <button
              onClick={applyFilters}
              className="flex-1 px-3 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              Apply
            </button>
            <button
              onClick={clearFilters}
              className="px-3 py-2 text-sm text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              Clear
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-4 py-3">
          <i className="bi bi-exclamation-circle"></i>
          {error}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-600">
                <th className="px-4 py-3 font-medium">Student ID</th>
                <th className="px-4 py-3 font-medium">Full Name</th>
                <th className="px-4 py-3 font-medium hidden md:table-cell">Department</th>
                <th className="px-4 py-3 font-medium">Session</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium hidden sm:table-cell">Check-in</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="border-b border-slate-100">
                    {Array.from({ length: 7 }).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 bg-slate-100 rounded animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    <i className="bi bi-inbox text-3xl block mb-2 text-slate-300"></i>
                    No attendance records found
                  </td>
                </tr>
              ) : (
                records.map((r) => (
                  <tr
                    key={r.id}
                    className="border-b border-slate-100 hover:bg-slate-50/50"
                  >
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {r.student?.student_id || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {r.student
                        ? `${r.student.first_name} ${r.student.last_name}`
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600 hidden md:table-cell">
                      {r.student?.department || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {r.session?.title || `#${r.session_id}`}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {r.attendance_date}
                    </td>
                    <td className="px-4 py-3 text-slate-600 hidden sm:table-cell whitespace-nowrap">
                      {r.check_in_time
                        ? new Date(r.check_in_time).toLocaleTimeString()
                        : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                          r.status === "present"
                            ? "bg-emerald-100 text-emerald-700"
                            : r.status === "late"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {total > limit && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50">
            <p className="text-sm text-slate-600">
              Showing {skip + 1}–{Math.min(skip + limit, total)} of {total}
            </p>
            <div className="flex gap-2">
              <button
                disabled={skip === 0}
                onClick={() => setSkip(Math.max(0, skip - limit))}
                className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg disabled:opacity-40 hover:bg-white"
              >
                Previous
              </button>
              <span className="px-3 py-1.5 text-sm text-slate-600">
                {currentPage} / {pageCount}
              </span>
              <button
                disabled={skip + limit >= total}
                onClick={() => setSkip(skip + limit)}
                className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg disabled:opacity-40 hover:bg-white"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
