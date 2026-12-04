import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import API from "../config/API";
import ConfirmDialog from "../components/ConfirmDialog";
import Toast from "../components/Toast";

const EMPTY_FORM = {
  student_id: "",
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  department: "",
  year_of_study: 1,
  gender: "",
};

export default function Students() {
  const navigate = useNavigate();
  const [students, setStudents] = useState([]);
  const [total, setTotal] = useState(0);
  const [skip, setSkip] = useState(0);
  const [limit] = useState(10);
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [isActive, setIsActive] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState("create");
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [selected, setSelected] = useState(null);

  const [confirm, setConfirm] = useState({
    open: false,
    title: "",
    message: "",
    action: null,
    danger: false,
  });
  const [confirmLoading, setConfirmLoading] = useState(false);

  const [toast, setToast] = useState({ message: "", type: "success" });

  const showToast = (message, type = "success") => {
    setToast({ message, type });
  };

  const fetchStudents = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const params = { skip, limit };
      if (search.trim()) params.search = search.trim();
      if (department) params.department = department;
      if (isActive !== "") params.is_active = isActive === "true";

      const res = await API.get("/students/", { params });
      setStudents(res.data.items || []);
      setTotal(res.data.total || 0);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load students");
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, [skip, limit, search, department, isActive]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  const [searchInput, setSearchInput] = useState("");
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput);
      setSkip(0);
    }, 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  const openCreate = () => {
    setFormMode("create");
    setFormData(EMPTY_FORM);
    setEditingId(null);
    setFormErrors({});
    setFormOpen(true);
  };

  const openEdit = (student) => {
    setFormMode("edit");
    setFormData({
      student_id: student.student_id || "",
      first_name: student.first_name || "",
      last_name: student.last_name || "",
      email: student.email || "",
      phone: student.phone || "",
      department: student.department || "",
      year_of_study: student.year_of_study || 1,
      gender: student.gender || "",
    });
    setEditingId(student.id);
    setFormErrors({});
    setFormOpen(true);
  };

  const openDetails = (student) => {
    setSelected(student);
    setDetailsOpen(true);
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === "year_of_study" ? Number(value) : value,
    }));
  };

  const validateForm = () => {
    const errs = {};
    if (!formData.student_id || formData.student_id.length < 3)
      errs.student_id = "Student ID must be at least 3 characters";
    if (!formData.first_name) errs.first_name = "First name is required";
    if (!formData.last_name) errs.last_name = "Last name is required";
    if (!formData.department || formData.department.length < 2)
      errs.department = "Department is required";
    if (!formData.year_of_study || formData.year_of_study < 1 || formData.year_of_study > 10)
      errs.year_of_study = "Year must be between 1 and 10";
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setFormLoading(true);
    try {
      const payload = {
        student_id: formData.student_id.trim(),
        first_name: formData.first_name.trim(),
        last_name: formData.last_name.trim(),
        department: formData.department.trim(),
        year_of_study: formData.year_of_study,
      };
      if (formData.email) payload.email = formData.email.trim();
      if (formData.phone) payload.phone = formData.phone.trim();
      if (formData.gender) payload.gender = formData.gender;

      if (formMode === "create") {
        await API.post("/students/", payload);
        showToast("Student created successfully");
      } else {
        await API.put(`/students/${editingId}`, payload);
        showToast("Student updated successfully");
      }
      setFormOpen(false);
      fetchStudents();
    } catch (err) {
      const detail = err.response?.data?.detail;
      if (typeof detail === "string") {
        showToast(detail, "error");
      } else if (Array.isArray(detail)) {
        showToast(detail.map((d) => d.msg).join(", "), "error");
      } else {
        showToast("Operation failed", "error");
      }
    } finally {
      setFormLoading(false);
    }
  };

  const toggleStatus = (student) => {
    setConfirm({
      open: true,
      title: student.is_active ? "Deactivate Student" : "Activate Student",
      message: `Are you sure you want to ${
        student.is_active ? "deactivate" : "activate"
      } ${student.first_name} ${student.last_name}?`,
      danger: student.is_active,
      action: async () => {
        setConfirmLoading(true);
        try {
          await API.patch(`/students/${student.id}/status`, {
            is_active: !student.is_active,
          });
          showToast(`Student ${student.is_active ? "deactivated" : "activated"}`);
          fetchStudents();
        } catch (err) {
          showToast(err.response?.data?.detail || "Failed to update status", "error");
        } finally {
          setConfirmLoading(false);
          setConfirm((c) => ({ ...c, open: false }));
        }
      },
    });
  };

  const deleteStudent = (student) => {
    setConfirm({
      open: true,
      title: "Delete Student",
      message: `Permanently delete ${student.first_name} ${student.last_name} (${student.student_id})? This cannot be undone.`,
      danger: true,
      action: async () => {
        setConfirmLoading(true);
        try {
          await API.delete(`/students/${student.id}`);
          showToast("Student deleted");
          fetchStudents();
        } catch (err) {
          showToast(err.response?.data?.detail || "Failed to delete student", "error");
        } finally {
          setConfirmLoading(false);
          setConfirm((c) => ({ ...c, open: false }));
        }
      },
    });
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const currentPage = Math.floor(skip / limit) + 1;

  const deptOptions = [
    ...new Set(students.map((s) => s.department).filter(Boolean)),
  ].sort();

  return (
    <div className="space-y-5">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "success" })}
      />

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <i className="bi bi-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm"></i>
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name or ID…"
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <select
            value={department}
            onChange={(e) => {
              setDepartment(e.target.value);
              setSkip(0);
            }}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="">All Departments</option>
            {deptOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select
            value={isActive}
            onChange={(e) => {
              setIsActive(e.target.value);
              setSkip(0);
            }}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="">All Status</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
          <button
            onClick={fetchStudents}
            className="p-2 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50"
            title="Refresh"
          >
            <i className="bi bi-arrow-clockwise"></i>
          </button>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <i className="bi bi-person-plus"></i>
          Add Student
        </button>
      </div>

      {error && (
        <div className="bg-red-50 text-red-700 px-4 py-3 rounded-lg text-sm flex items-center gap-2">
          <i className="bi bi-exclamation-circle"></i>
          {error}
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-left px-4 py-3 font-medium">Student ID</th>
                <th className="text-left px-4 py-3 font-medium">Full Name</th>
                <th className="text-left px-4 py-3 font-medium hidden md:table-cell">Email</th>
                <th className="text-left px-4 py-3 font-medium hidden lg:table-cell">Phone</th>
                <th className="text-left px-4 py-3 font-medium">Department</th>
                <th className="text-left px-4 py-3 font-medium hidden sm:table-cell">Year</th>
                <th className="text-left px-4 py-3 font-medium hidden lg:table-cell">Gender</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="text-right px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-t border-slate-100">
                    <td colSpan={9} className="px-4 py-4">
                      <div className="h-5 bg-slate-100 rounded animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                    <i className="bi bi-people text-3xl block mb-2"></i>
                    No students found
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr key={s.id} className="border-t border-slate-100 hover:bg-slate-50/50">
                    <td className="px-4 py-3 font-medium text-slate-800">{s.student_id}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {s.first_name} {s.last_name}
                    </td>
                    <td className="px-4 py-3 text-slate-600 hidden md:table-cell">
                      {s.email || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600 hidden lg:table-cell">
                      {s.phone || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{s.department}</td>
                    <td className="px-4 py-3 text-slate-600 hidden sm:table-cell">
                      {s.year_of_study}
                    </td>
                    <td className="px-4 py-3 text-slate-600 hidden lg:table-cell">
                      {s.gender || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                          s.is_active
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {s.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openDetails(s)}
                          className="p-1.5 rounded text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                          title="View"
                        >
                          <i className="bi bi-eye"></i>
                        </button>
                        <button
                          onClick={() => openEdit(s)}
                          className="p-1.5 rounded text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                          title="Edit"
                        >
                          <i className="bi bi-pencil"></i>
                        </button>
                        <button
                          onClick={() => navigate(`/face-registration/${s.id}`)}
                          className="p-1.5 rounded text-slate-500 hover:bg-slate-100 hover:text-emerald-600"
                          title="Register Face"
                        >
                          <i className="bi bi-person-bounding-box"></i>
                        </button>
                        <button
                          onClick={() => toggleStatus(s)}
                          className="p-1.5 rounded text-slate-500 hover:bg-slate-100 hover:text-amber-600"
                          title={s.is_active ? "Deactivate" : "Activate"}
                        >
                          <i
                            className={`bi ${
                              s.is_active ? "bi-pause-circle" : "bi-play-circle"
                            }`}
                          ></i>
                        </button>
                        <button
                          onClick={() => deleteStudent(s)}
                          className="p-1.5 rounded text-slate-500 hover:bg-red-50 hover:text-red-600"
                          title="Delete"
                        >
                          <i className="bi bi-trash"></i>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {!loading && total > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 text-sm">
            <p className="text-slate-500">
              Showing {skip + 1}–{Math.min(skip + limit, total)} of {total}
            </p>
            <div className="flex items-center gap-1">
              <button
                disabled={currentPage <= 1}
                onClick={() => setSkip(Math.max(0, skip - limit))}
                className="px-3 py-1.5 rounded border border-slate-300 disabled:opacity-40 hover:bg-slate-50"
              >
                <i className="bi bi-chevron-left"></i>
              </button>
              <span className="px-3 text-slate-600">
                {currentPage} / {totalPages}
              </span>
              <button
                disabled={currentPage >= totalPages}
                onClick={() => setSkip(skip + limit)}
                className="px-3 py-1.5 rounded border border-slate-300 disabled:opacity-40 hover:bg-slate-50"
              >
                <i className="bi bi-chevron-right"></i>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setFormOpen(false)}
          />
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-slate-800">
                {formMode === "create" ? "Add Student" : "Edit Student"}
              </h3>
              <button
                onClick={() => setFormOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <i className="bi bi-x-lg"></i>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Student ID <span className="text-red-500">*</span>
                  </label>
                  <input
                    name="student_id"
                    value={formData.student_id}
                    onChange={handleFormChange}
                    className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      formErrors.student_id ? "border-red-400" : "border-slate-300"
                    }`}
                    placeholder="e.g. HU/2024/001"
                  />
                  {formErrors.student_id && (
                    <p className="text-xs text-red-500 mt-1">{formErrors.student_id}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    First Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    name="first_name"
                    value={formData.first_name}
                    onChange={handleFormChange}
                    className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      formErrors.first_name ? "border-red-400" : "border-slate-300"
                    }`}
                  />
                  {formErrors.first_name && (
                    <p className="text-xs text-red-500 mt-1">{formErrors.first_name}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Last Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    name="last_name"
                    value={formData.last_name}
                    onChange={handleFormChange}
                    className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      formErrors.last_name ? "border-red-400" : "border-slate-300"
                    }`}
                  />
                  {formErrors.last_name && (
                    <p className="text-xs text-red-500 mt-1">{formErrors.last_name}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                  <input
                    name="email"
                    type="email"
                    value={formData.email}
                    onChange={handleFormChange}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Phone</label>
                  <input
                    name="phone"
                    value={formData.phone}
                    onChange={handleFormChange}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Department <span className="text-red-500">*</span>
                  </label>
                  <input
                    name="department"
                    value={formData.department}
                    onChange={handleFormChange}
                    className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      formErrors.department ? "border-red-400" : "border-slate-300"
                    }`}
                  />
                  {formErrors.department && (
                    <p className="text-xs text-red-500 mt-1">{formErrors.department}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Year of Study <span className="text-red-500">*</span>
                  </label>
                  <input
                    name="year_of_study"
                    type="number"
                    min={1}
                    max={10}
                    value={formData.year_of_study}
                    onChange={handleFormChange}
                    className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      formErrors.year_of_study ? "border-red-400" : "border-slate-300"
                    }`}
                  />
                  {formErrors.year_of_study && (
                    <p className="text-xs text-red-500 mt-1">{formErrors.year_of_study}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1">Gender</label>
                  <select
                    name="gender"
                    value={formData.gender}
                    onChange={handleFormChange}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="">Select…</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg"
                >
                  {formLoading && <i className="bi bi-arrow-repeat animate-spin"></i>}
                  {formMode === "create" ? "Create" : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {detailsOpen && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setDetailsOpen(false)}
          />
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-slate-800">Student Details</h3>
              <button
                onClick={() => setDetailsOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <i className="bi bi-x-lg"></i>
              </button>
            </div>
            <div className="space-y-3 text-sm">
              {[
                ["Student ID", selected.student_id],
                ["Full Name", `${selected.first_name} ${selected.last_name}`],
                ["Email", selected.email || "—"],
                ["Phone", selected.phone || "—"],
                ["Department", selected.department],
                ["Year of Study", selected.year_of_study],
                ["Gender", selected.gender || "—"],
                ["Status", selected.is_active ? "Active" : "Inactive"],
                [
                  "Registered",
                  selected.created_at
                    ? new Date(selected.created_at).toLocaleString()
                    : "—",
                ],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <span className="text-slate-500">{label}</span>
                  <span className="font-medium text-slate-800 text-right">{value}</span>
                </div>
              ))}
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={() => {
                  setDetailsOpen(false);
                  navigate(`/face-registration/${selected.id}`);
                }}
                className="px-4 py-2 text-sm font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg"
              >
                <i className="bi bi-person-bounding-box mr-1"></i>
                Register Face
              </button>
              <button
                onClick={() => {
                  setDetailsOpen(false);
                  openEdit(selected);
                }}
                className="px-4 py-2 text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg"
              >
                Edit
              </button>
              <button
                onClick={() => setDetailsOpen(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirm.open}
        title={confirm.title}
        message={confirm.message}
        danger={confirm.danger}
        loading={confirmLoading}
        confirmLabel={confirm.danger ? "Delete" : "Confirm"}
        onConfirm={() => confirm.action && confirm.action()}
        onCancel={() => setConfirm((c) => ({ ...c, open: false }))}
      />
    </div>
  );
}