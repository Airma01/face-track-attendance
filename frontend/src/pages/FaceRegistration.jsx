import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import API from "../config/API";
import { detectFaceFrame } from "../utils/faceDetection";
import CameraCapture from "../components/CameraCapture";
import Toast from "../components/Toast";
import ConfirmDialog from "../components/ConfirmDialog";

export default function FaceRegistration() {
  const { studentId } = useParams();
  const navigate = useNavigate();

  const [student, setStudent] = useState(null);
  const [status, setStatus] = useState(null); // { has_face, model_name, registered_at }
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [capturedBlob, setCapturedBlob] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [registering, setRegistering] = useState(false);
  const [message, setMessage] = useState({ text: "", type: "" });

  const [toast, setToast] = useState({ message: "", type: "success" });
  const [confirm, setConfirm] = useState({ open: false, action: null });
  const [confirmLoading, setConfirmLoading] = useState(false);

  const showToast = (msg, type = "success") => setToast({ message: msg, type });

  const loadData = useCallback(async () => {
    if (!studentId) return;
    setLoading(true);
    setError("");
    try {
      const [studentRes, statusRes] = await Promise.all([
        API.get(`/students/${studentId}`),
        API.get(`/faces/student/${studentId}`),
      ]);
      setStudent(studentRes.data);
      setStatus(statusRes.data);
    } catch (err) {
      const detail = err.response?.data?.detail || "Failed to load student";
      setError(typeof detail === "string" ? detail : "Failed to load student");
      if (err.response?.status === 404) {
        setStudent(null);
      }
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Clean up object URL
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleCapture = (blob) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const url = URL.createObjectURL(blob);
    setCapturedBlob(blob);
    setPreviewUrl(url);
    setMessage({ text: "", type: "" });
  };

  const handleRetake = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setCapturedBlob(null);
    setPreviewUrl(null);
    setMessage({ text: "", type: "" });
  };

  const handleRegister = async () => {
    if (!capturedBlob || !student) return;

    setRegistering(true);
    setMessage({ text: "", type: "" });

    try {
      const formData = new FormData();
      formData.append("file", capturedBlob, "face.jpg");

      // Do not set Content-Type manually so the browser adds the multipart boundary
      const res = await API.post(`/faces/register/${student.id}`, formData, {
        transformRequest: [
          (data, headers) => {
            if (data instanceof FormData) {
              delete headers["Content-Type"];
            }
            return data;
          },
        ],
      });

      setMessage({
        text: res.data.message || "Face registered successfully",
        type: "success",
      });
      showToast("Face registered successfully");
      setCapturedBlob(null);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
      // Refresh status
      const statusRes = await API.get(`/faces/student/${student.id}`);
      setStatus(statusRes.data);
    } catch (err) {
      const detail = err.response?.data?.detail;
      let text = "Registration failed";
      if (typeof detail === "string") text = detail;
      else if (Array.isArray(detail)) text = detail.map((d) => d.msg).join(", ");
      setMessage({ text, type: "error" });
      showToast(text, "error");
    } finally {
      setRegistering(false);
    }
  };

  const handleDelete = () => {
    setConfirm({
      open: true,
      action: async () => {
        setConfirmLoading(true);
        try {
          await API.delete(`/faces/student/${student.id}`);
          showToast("Face registration removed");
          setStatus({ has_face: false, model_name: null, registered_at: null });
          setMessage({ text: "", type: "" });
        } catch (err) {
          showToast(err.response?.data?.detail || "Failed to delete face", "error");
        } finally {
          setConfirmLoading(false);
          setConfirm((c) => ({ ...c, open: false }));
        }
      },
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-500">
        <i className="bi bi-arrow-repeat animate-spin text-2xl mr-2"></i>
        Loading…
      </div>
    );
  }

  if (error || !student) {
    return (
      <div className="max-w-lg mx-auto mt-10 text-center space-y-4">
        <div className="text-red-600 bg-red-50 border border-red-100 rounded-xl p-6">
          <i className="bi bi-exclamation-triangle text-3xl block mb-2"></i>
          <p className="font-medium">{error || "Student not found"}</p>
        </div>
        <Link
          to="/students"
          className="inline-flex items-center gap-2 text-sm text-blue-600 hover:underline"
        >
          <i className="bi bi-arrow-left"></i>
          Back to Students
        </Link>
      </div>
    );
  }

  const alreadyRegistered = status?.has_face === true;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "success" })}
      />

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            to="/students"
            className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-blue-600 mb-2"
          >
            <i className="bi bi-arrow-left"></i>
            Students
          </Link>
          <h1 className="text-xl font-semibold text-slate-800">Face Registration</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Capture and register a face for this student
          </p>
        </div>
      </div>

      {/* Student info card */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-lg font-semibold">
            {student.first_name?.[0]}
            {student.last_name?.[0]}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="font-semibold text-slate-800 truncate">
              {student.first_name} {student.last_name}
            </h2>
            <p className="text-sm text-slate-500">
              {student.student_id} · {student.department} · Year {student.year_of_study}
            </p>
          </div>
          <div>
            {alreadyRegistered ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700">
                <i className="bi bi-check-circle-fill"></i>
                Face registered
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700">
                <i className="bi bi-exclamation-circle"></i>
                No face registered
              </span>
            )}
          </div>
        </div>

        {alreadyRegistered && status?.registered_at && (
          <p className="text-xs text-slate-400 mt-3">
            Registered {new Date(status.registered_at).toLocaleString()}
            {status.model_name ? ` · model: ${status.model_name}` : ""}
          </p>
        )}
      </div>

      {/* Already registered – offer delete */}
      {alreadyRegistered && (
        <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-amber-800">
            This student already has a face registered. Delete it first if you want to
            register a new one.
          </p>
          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg"
          >
            <i className="bi bi-trash"></i>
            Delete Face
          </button>
        </div>
      )}

      {/* Camera / capture section – only when no face yet */}
      {!alreadyRegistered && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-5">
          <h3 className="font-medium text-slate-800 flex items-center gap-2">
            <i className="bi bi-camera-video"></i>
            Capture Face
          </h3>

          <p className="text-sm text-slate-500">
            Position the student so that exactly one face is clearly visible. Good lighting
            helps detection.
          </p>

          {!capturedBlob ? (
            <CameraCapture
              onCapture={handleCapture}
              onFaceDetection={detectFaceFrame}
              disabled={registering}
            />
          ) : (
            <div className="space-y-4">
              <div className="relative bg-slate-900 rounded-xl overflow-hidden aspect-video flex items-center justify-center">
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt="Captured face"
                    className="w-full h-full object-contain"
                  />
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleRegister}
                  disabled={registering}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg transition-colors"
                >
                  {registering ? (
                    <i className="bi bi-arrow-repeat animate-spin"></i>
                  ) : (
                    <i className="bi bi-person-check"></i>
                  )}
                  {registering ? "Registering…" : "Register Face"}
                </button>
                <button
                  type="button"
                  onClick={handleRetake}
                  disabled={registering}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors"
                >
                  <i className="bi bi-arrow-counterclockwise"></i>
                  Retake
                </button>
              </div>
            </div>
          )}

          {message.text && (
            <div
              className={`flex items-start gap-2 text-sm rounded-lg px-3 py-2 border ${
                message.type === "success"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                  : "bg-red-50 text-red-600 border-red-100"
              }`}
            >
              <i
                className={`bi mt-0.5 ${
                  message.type === "success"
                    ? "bi-check-circle"
                    : "bi-exclamation-circle"
                }`}
              ></i>
              <span>{message.text}</span>
            </div>
          )}
        </div>
      )}

      {/* Tips */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-slate-600 space-y-1">
        <p className="font-medium text-slate-700">Tips for successful registration</p>
        <ul className="list-disc list-inside space-y-0.5">
          <li>Only one face should be in the frame</li>
          <li>Face the camera directly with good lighting</li>
          <li>Remove sunglasses or heavy face coverings</li>
          <li>The system rejects images with zero or multiple faces</li>
        </ul>
      </div>

      <ConfirmDialog
        open={confirm.open}
        title="Delete Face Registration"
        message={`Remove the registered face for ${student.first_name} ${student.last_name}? You can register a new face afterwards.`}
        danger
        loading={confirmLoading}
        confirmLabel="Delete"
        onConfirm={() => confirm.action && confirm.action()}
        onCancel={() => setConfirm((c) => ({ ...c, open: false }))}
      />
    </div>
  );
}