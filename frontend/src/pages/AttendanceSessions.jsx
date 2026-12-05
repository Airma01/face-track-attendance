import { useEffect, useState, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../config/API";
import Toast from "../components/Toast";
import ConfirmDialog from "../components/ConfirmDialog";

const STATUS_STYLES = {
  scheduled: "bg-blue-100 text-blue-700",
  active: "bg-emerald-100 text-emerald-700",
  completed: "bg-slate-100 text-slate-600",
  cancelled: "bg-red-100 text-red-700",
};

function formatTime(t) {
  if (!t) return "—";
  return String(t).slice(0, 5);
}

function formatDate(d) {
  if (!d) return "—";
  try {
    return new Date(d + (d.length === 10 ? "T00:00:00" : "")).toLocaleDateString();
  } catch {
    return d;
  }
}

export default function AttendanceSessions() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState({ message: "", type: "success" });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [skip, setSkip] = useState(0);
  const limit = 20;

  const [confirm, setConfirm] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    title: "",
    course_name: "",
    department: "",
    session_date: new Date().toISOString().slice(0, 10),
    start_time: "",
    end_time: "",
    notes: "",
  });
  const [formErrors, setFormErrors] = useState({});

  const showToast = (message, type = "success") => setToast({ message, type });

  const loadSessions = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const params = { skip, limit };
      if (statusFilter) params.status = statusFilter;
      if (dateFilter) params.session_date = dateFilter;
      if (search.trim()) params.search = search.trim();

      const res = await API.get("/attendance/sessions", { params });
      setSessions(res.data.items || []);
      setTotal(res.data.total || 0);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load sessions");
    } finally {
      setLoading(false);
    }
  }, [skip, statusFilter, dateFilter, search]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const validateForm = () => {
    const errs = {};
    if (!form.title.trim()) errs.title = "Title is required";
    if (!form.session_date) errs.session_date = "Date is required";
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    setCreating(true);
    try {
      const payload = {
        title: form.title.trim(),
        course_name: form.course_name.trim() || null,
        department: form.department.trim() || null,
        session_date: form.session_date,
        start_time: form.start_time || null,
        end_time: form.end_time || null,
        notes: form.notes.trim() || null,
      };
      await API.post("/attendance/sessions", payload);
      showToast("Session created successfully");
      setShowCreate(false);
      setForm({
        title: "",
        course_name: "",
        department: "",
        session_date: new Date().toISOString().slice(0, 10),
        start_time: "",
        end_time: "",
        notes: "",
      });
      setSkip(0);
      loadSessions();
    } catch (err) {
      const detail = err.response?.data?.detail;
      showToast(typeof detail === "string" ? detail : "Failed to create session", "error");
    } finally {
      setCreating(false);
    }
  };

  const changeStatus = async (session, newStatus) => {
    setActionLoading(true);
    try {
      await API.patch(`/attendance/sessions/${session.id}/status`, { status: newStatus });
      showToast(`Session marked as ${newStatus}`);
      setConfirm(null);
      loadSessions();
    } catch (err) {
      showToast(err.response?.data?.detail || "Failed to update status", "error");
    } finally {
      setActionLoading(false);
    }
  };

  const pageCount = Math.ceil(total / limit) || 1;
  const currentPage = Math.floor(skip / limit) + 1;

  return (
    <div className="space-y-6">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "success" })}
      />

      {confirm && (
        <ConfirmDialog
          open={Boolean(confirm)}
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.label}
          danger={confirm.danger}
          loading={actionLoading}
          onConfirm={() => changeStatus(confirm.session, confirm.status)}
          onCancel={() => setConfirm(null)}
        />
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-800">Attendance Sessions</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Create and manage attendance sessions
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
        >
          <i className="bi bi-plus-lg"></i>
          New Session
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <i className="bi bi-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i>
            <input
              type="text"
              placeholder="Search title, course…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setSkip(0);
              }}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setSkip(0);
            }}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setSkip(0);
            }}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            onClick={() => {
              setSearch("");
              setStatusFilter("");
              setDateFilter("");
              setSkip(0);
            }}
            className="px-3 py-2 text-sm text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
          >
            Clear filters
          </button>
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
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 font-medium hidden md:table-cell">Course</th>
                <th className="px-4 py-3 font-medium hidden lg:table-cell">Department</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium hidden sm:table-cell">Time</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-center">Present</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-slate-100">
                    {Array.from({ length: 8 }).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 bg-slate-100 rounded animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : sessions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                    <i className="bi bi-calendar-x text-3xl block mb-2 text-slate-300"></i>
                    No sessions found
                  </td>
                </tr>
              ) : (
                sessions.map((s) => (
                  <tr
                    key={s.id}
                    className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{s.title}</div>
                      {s.notes && (
                        <div className="text-xs text-slate-400 truncate max-w-[200px]">
                          {s.notes}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600 hidden md:table-cell">
                      {s.course_name || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600 hidden lg:table-cell">
                      {s.department || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {formatDate(s.session_date)}
                    </td>
                    <td className="px-4 py-3 text-slate-600 hidden sm:table-cell whitespace-nowrap">
                      {formatTime(s.start_time)} – {formatTime(s.end_time)}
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
                      {s.record_count ?? 0}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {s.status === "active" && (
                          <button
                            title="Take attendance"
                            onClick={() => navigate(`/take-attendance/${s.id}`)}
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"
                          >
                            <i className="bi bi-camera-video"></i>
                          </button>
                        )}
                        {s.status === "scheduled" && (
                          <button
                            title="Activate"
                            onClick={() =>
                              setConfirm({
                                session: s,
                                status: "active",
                                title: "Activate Session",
                                message: `Activate "${s.title}"? Students can then check in.`,
                                label: "Activate",
                                danger: false,
                              })
                            }
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg"
                          >
                            <i className="bi bi-play-fill"></i>
                          </button>
                        )}
                        {s.status === "active" && (
                          <button
                            title="Complete"
                            onClick={() =>
                              setConfirm({
                                session: s,
                                status: "completed",
                                title: "Complete Session",
                                message: `Mark "${s.title}" as completed? No more attendance can be recorded.`,
                                label: "Complete",
                                danger: false,
                              })
                            }
                            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg"
                          >
                            <i className="bi bi-check-lg"></i>
                          </button>
                        )}
                        {(s.status === "scheduled" || s.status === "active") && (
                          <button
                            title="Cancel"
                            onClick={() =>
                              setConfirm({
                                session: s,
                                status: "cancelled",
                                title: "Cancel Session",
                                message: `Cancel "${s.title}"? This cannot be undone.`,
                                label: "Cancel Session",
                                danger: true,
                              })
                            }
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                          >
                            <i className="bi bi-x-lg"></i>
                          </button>
                        )}
                        <Link
                          to={`/attendance-records?session_id=${s.id}`}
                          title="View records"
                          className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg"
                        >
                          <i className="bi bi-list-ul"></i>
                        </Link>
                      </div>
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

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-800">New Attendance Session</h2>
              <button
                onClick={() => setShowCreate(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded"
              >
                <i className="bi bi-x-lg"></i>
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className={`w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    formErrors.title ? "border-red-300" : "border-slate-200"
                  }`}
                  placeholder="e.g. CS101 Morning Lecture"
                />
                {formErrors.title && (
                  <p className="mt-1 text-xs text-red-500">{formErrors.title}</p>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Course / Subject
                  </label>
                  <input
                    type="text"
                    value={form.course_name}
                    onChange={(e) => setForm({ ...form, course_name: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Optional"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Optional"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={form.session_date}
                    onChange={(e) => setForm({ ...form, session_date: e.target.value })}
                    className={`w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      formErrors.session_date ? "border-red-300" : "border-slate-200"
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Start time
                  </label>
                  <input
                    type="time"
                    value={form.start_time}
                    onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    End time
                  </label>
                  <input
                    type="time"
                    value={form.end_time}
                    onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
                <textarea
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  rows={2}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Optional notes"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg"
                >
                  {creating && <i className="bi bi-arrow-repeat animate-spin"></i>}
                  Create Session
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
