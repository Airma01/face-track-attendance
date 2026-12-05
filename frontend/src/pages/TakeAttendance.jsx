import { useEffect, useState, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import API from "../config/API";
import { recognizeMultiAttendanceFrame } from "../utils/faceDetection";
import CameraCapture from "../components/CameraCapture";
import Toast from "../components/Toast";

const STATUS_STYLES = {
  scheduled: "bg-blue-100 text-blue-700",
  active: "bg-emerald-100 text-emerald-700",
  completed: "bg-slate-100 text-slate-600",
  cancelled: "bg-red-100 text-red-700",
};

export default function TakeAttendance() {
  const { sessionId } = useParams();
  const [session, setSession] = useState(null);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState(null);
  const [toast, setToast] = useState({ message: "", type: "success" });
  const [capturedBlob, setCapturedBlob] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [liveResult, setLiveResult] = useState(null);

  const showToast = (message, type = "success") => setToast({ message, type });

  const loadSession = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const res = await API.get(`/attendance/sessions/${sessionId}`);
      setSession(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load session");
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  const loadRecords = useCallback(async () => {
    try {
      const res = await API.get(`/attendance/sessions/${sessionId}/records`, {
        params: { skip: 0, limit: 50 },
      });
      setRecords(res.data.items || []);
    } catch {
      // non-fatal
    }
  }, [sessionId]);

  useEffect(() => {
    loadSession();
    loadRecords();
  }, [loadSession, loadRecords]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleCapture = (blob) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(blob));
    setCapturedBlob(blob);
    setResult(null);
  };

  const handleRetake = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setCapturedBlob(null);
    setResult(null);
  };

  const handleLiveDetectionResult = useCallback((data) => {
    setLiveResult(data);
    if (
      data.attendance_recorded_count > 0 ||
      data.duplicate_count > 0
    ) {
      loadRecords();
      loadSession();
    }
  }, [loadRecords, loadSession]);

  const handleRecognize = async () => {
    if (!capturedBlob || !session || session.status !== "active") return;

    setProcessing(true);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", capturedBlob, "face.jpg");

      const res = await API.post(`/attendance/recognize/${sessionId}`, formData, {
        transformRequest: [
          (data, headers) => {
            if (data instanceof FormData) {
              delete headers["Content-Type"];
            }
            return data;
          },
        ],
      });

      const data = res.data;
      setResult(data);

      if (data.attendance_recorded) {
        showToast(
          `Attendance recorded: ${data.student?.first_name} ${data.student?.last_name}`,
          "success"
        );
        loadRecords();
        loadSession();
      } else if (data.duplicate) {
        showToast(data.message || "Attendance already recorded", "warning");
      } else if (data.recognized) {
        showToast(data.message || "Could not record attendance", "warning");
      } else {
        showToast(data.message || "Unknown person", "error");
      }
    } catch (err) {
      const detail = err.response?.data?.detail;
      let text = "Recognition failed";
      if (typeof detail === "string") text = detail;
      else if (Array.isArray(detail)) text = detail.map((d) => d.msg).join(", ");
      setResult({
        recognized: false,
        attendance_recorded: false,
        duplicate: false,
        student: null,
        message: text,
      });
      showToast(text, "error");
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <div className="inline-block w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4"></div>
          <p className="text-slate-600">Loading session…</p>
        </div>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-4 py-3">
          <i className="bi bi-exclamation-circle"></i>
          {error || "Session not found"}
        </div>
        <Link
          to="/attendance-sessions"
          className="inline-flex items-center gap-2 text-sm text-blue-600 hover:underline"
        >
          <i className="bi bi-arrow-left"></i>
          Back to sessions
        </Link>
      </div>
    );
  }

  const isActive = session.status === "active";

  return (
    <div className="space-y-6">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "success" })}
      />

      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-xl font-semibold text-slate-800">{session.title}</h1>
              <span
                className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                  STATUS_STYLES[session.status] || "bg-slate-100 text-slate-600"
                }`}
              >
                {session.status}
              </span>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
              {session.course_name && (
                <span>
                  <i className="bi bi-book me-1"></i>
                  {session.course_name}
                </span>
              )}
              {session.department && (
                <span>
                  <i className="bi bi-building me-1"></i>
                  {session.department}
                </span>
              )}
              <span>
                <i className="bi bi-calendar me-1"></i>
                {session.session_date}
              </span>
              {(session.start_time || session.end_time) && (
                <span>
                  <i className="bi bi-clock me-1"></i>
                  {session.start_time?.slice(0, 5) || "—"} –{" "}
                  {session.end_time?.slice(0, 5) || "—"}
                </span>
              )}
              <span>
                <i className="bi bi-people me-1"></i>
                {session.record_count ?? 0} present
              </span>
            </div>
          </div>
          <Link
            to="/attendance-sessions"
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-800"
          >
            <i className="bi bi-arrow-left"></i>
            Sessions
          </Link>
        </div>

        {!isActive && (
          <div className="mt-4 flex items-start gap-2 text-sm text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
            <i className="bi bi-exclamation-triangle mt-0.5"></i>
            <span>
              This session is <strong>{session.status}</strong>. Only active sessions
              can record attendance.
            </span>
          </div>
        )}
      </div>

      {liveResult && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            ["Detected faces", liveResult.detected_faces ?? 0, "bi-camera"],
            ["Recognized", liveResult.recognized_count ?? 0, "bi-person-check"],
            ["Unknown", liveResult.unknown_count ?? 0, "bi-person-x"],
            ["Present", session.record_count ?? 0, "bi-people"],
          ].map(([label, value, icon]) => (
            <div
              key={label}
              className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  {label}
                </span>
                <i className={`bi ${icon} text-slate-400`}></i>
              </div>
              <p className="mt-2 text-2xl font-semibold text-slate-800">{value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">
            Face Capture
          </h2>

          {!previewUrl ? (
            <CameraCapture
              onCapture={handleCapture}
              onFaceDetection={(blob, signal) =>
                recognizeMultiAttendanceFrame(sessionId, blob, signal)
              }
              onDetectionResult={handleLiveDetectionResult}
              disabled={!isActive || processing}
            />
          ) : (
            <div className="space-y-3">
              <div className="relative bg-slate-900 rounded-xl overflow-hidden aspect-video">
                <img
                  src={previewUrl}
                  alt="Captured face"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleRecognize}
                  disabled={!isActive || processing}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-lg transition-colors"
                >
                  {processing ? (
                    <i className="bi bi-arrow-repeat animate-spin"></i>
                  ) : (
                    <i className="bi bi-person-check"></i>
                  )}
                  {processing ? "Recognizing…" : "Recognize & Record"}
                </button>
                <button
                  type="button"
                  onClick={handleRetake}
                  disabled={processing}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg"
                >
                  <i className="bi bi-arrow-counterclockwise"></i>
                  Retake
                </button>
              </div>
            </div>
          )}

          {result && (
            <div
              className={`rounded-xl border p-4 ${
                result.attendance_recorded
                  ? "bg-emerald-50 border-emerald-200"
                  : result.duplicate
                  ? "bg-amber-50 border-amber-200"
                  : result.recognized
                  ? "bg-amber-50 border-amber-200"
                  : "bg-red-50 border-red-200"
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                    result.attendance_recorded
                      ? "bg-emerald-100 text-emerald-600"
                      : result.duplicate || result.recognized
                      ? "bg-amber-100 text-amber-600"
                      : "bg-red-100 text-red-600"
                  }`}
                >
                  <i
                    className={`bi text-lg ${
                      result.attendance_recorded
                        ? "bi-check-lg"
                        : result.duplicate
                        ? "bi-arrow-repeat"
                        : result.recognized
                        ? "bi-exclamation-triangle"
                        : "bi-x-lg"
                    }`}
                  ></i>
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-slate-800">
                    {result.attendance_recorded
                      ? "Attendance Recorded"
                      : result.duplicate
                      ? "Already Recorded"
                      : result.recognized
                      ? "Not Recorded"
                      : "Unknown Person"}
                  </p>
                  <p className="text-sm text-slate-600 mt-0.5">{result.message}</p>
                  {result.student && (
                    <div className="mt-2 text-sm text-slate-700 space-y-0.5">
                      <p>
                        <span className="text-slate-500">Name:</span>{" "}
                        {result.student.first_name} {result.student.last_name}
                      </p>
                      <p>
                        <span className="text-slate-500">ID:</span>{" "}
                        {result.student.student_id}
                      </p>
                      <p>
                        <span className="text-slate-500">Department:</span>{" "}
                        {result.student.department}
                      </p>
                      {result.similarity != null && (
                        <p>
                          <span className="text-slate-500">Similarity:</span>{" "}
                          {(result.similarity * 100).toFixed(1)}%
                        </p>
                      )}
                      {result.attendance?.check_in_time && (
                        <p>
                          <span className="text-slate-500">Check-in:</span>{" "}
                          {new Date(result.attendance.check_in_time).toLocaleTimeString()}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">
              Recent Check-ins
            </h2>
            <button
              onClick={loadRecords}
              className="text-sm text-blue-600 hover:text-blue-700"
            >
              <i className="bi bi-arrow-clockwise"></i>
            </button>
          </div>

          {records.length === 0 ? (
            <div className="text-center py-10 text-slate-400">
              <i className="bi bi-people text-3xl block mb-2"></i>
              <p className="text-sm">No attendance recorded yet</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-[480px] overflow-y-auto">
              {records.map((r) => (
                <li key={r.id} className="py-3 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                    <i className="bi bi-person-check"></i>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-800 truncate">
                      {r.student
                        ? `${r.student.first_name} ${r.student.last_name}`
                        : `Student #${r.student_id}`}
                    </p>
                    <p className="text-xs text-slate-500">
                      {r.student?.student_id}
                      {r.student?.department ? ` · ${r.student.department}` : ""}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 capitalize">
                      {r.status}
                    </span>
                    {r.check_in_time && (
                      <p className="text-xs text-slate-400 mt-0.5">
                        {new Date(r.check_in_time).toLocaleTimeString()}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
