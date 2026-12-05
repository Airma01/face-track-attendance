import { useState, useEffect } from "react";
import API from "../config/API";
import { detectFaceFrame } from "../utils/faceDetection";
import CameraCapture from "../components/CameraCapture";
import Toast from "../components/Toast";

export default function FaceRecognition() {
  const [capturedBlob, setCapturedBlob] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [recognizing, setRecognizing] = useState(false);
  const [result, setResult] = useState(null);
  const [toast, setToast] = useState({ message: "", type: "success" });

  const showToast = (message, type = "success") => setToast({ message, type });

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

  const handleRecognize = async () => {
    if (!capturedBlob) return;

    setRecognizing(true);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", capturedBlob, "face.jpg");

      const res = await API.post("/faces/recognize", formData, {
        transformRequest: [
          (data, headers) => {
            if (data instanceof FormData) {
              delete headers["Content-Type"];
            }
            return data;
          },
        ],
      });

      setResult(res.data);

      if (res.data.recognized) {
        showToast("Student recognized", "success");
      } else {
        showToast(res.data.message || "Not recognized", "warning");
      }
    } catch (err) {
      const detail = err.response?.data?.detail;
      let text = "Recognition failed";
      if (typeof detail === "string") text = detail;
      else if (Array.isArray(detail)) text = detail.map((d) => d.msg).join(", ");
      setResult({
        recognized: false,
        student: null,
        similarity: null,
        message: text,
      });
      showToast(text, "error");
    } finally {
      setRecognizing(false);
    }
  };

  const similarityPct =
    result?.similarity != null ? Math.round(result.similarity * 100) : null;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "success" })}
      />

      <div>
        <h1 className="text-xl font-semibold text-slate-800">Face Recognition</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Capture a face to identify a registered student. Attendance is not recorded in
          this stage.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-5">
        <h3 className="font-medium text-slate-800 flex items-center gap-2">
          <i className="bi bi-camera-video"></i>
          Camera
        </h3>

        {!capturedBlob ? (
          <CameraCapture
            onCapture={handleCapture}
            onFaceDetection={detectFaceFrame}
            disabled={recognizing}
          />
        ) : (
          <div className="space-y-4">
            <div className="relative bg-slate-900 rounded-xl overflow-hidden aspect-video flex items-center justify-center">
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt="Captured frame"
                  className="w-full h-full object-contain"
                />
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleRecognize}
                disabled={recognizing}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg transition-colors"
              >
                {recognizing ? (
                  <i className="bi bi-arrow-repeat animate-spin"></i>
                ) : (
                  <i className="bi bi-search"></i>
                )}
                {recognizing ? "Recognizing…" : "Capture & Recognize"}
              </button>
              <button
                type="button"
                onClick={handleRetake}
                disabled={recognizing}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors"
              >
                <i className="bi bi-arrow-counterclockwise"></i>
                Retake
              </button>
            </div>
          </div>
        )}
      </div>

      {result && (
        <div
          className={`rounded-xl border p-5 shadow-sm ${
            result.recognized
              ? "bg-emerald-50 border-emerald-200"
              : "bg-slate-50 border-slate-200"
          }`}
        >
          {result.recognized && result.student ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-emerald-700">
                <i className="bi bi-check-circle-fill text-xl"></i>
                <span className="font-semibold">Student recognized</span>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-lg font-semibold shrink-0">
                  {result.student.first_name?.[0]}
                  {result.student.last_name?.[0]}
                </div>
                <div className="min-w-0 space-y-1 text-sm">
                  <p className="font-semibold text-slate-800 text-base">
                    {result.student.first_name} {result.student.last_name}
                  </p>
                  <p className="text-slate-600">
                    <span className="text-slate-500">Student ID:</span>{" "}
                    {result.student.student_id}
                  </p>
                  <p className="text-slate-600">
                    <span className="text-slate-500">Department:</span>{" "}
                    {result.student.department}
                  </p>
                  {similarityPct != null && (
                    <p className="text-slate-600">
                      <span className="text-slate-500">Similarity:</span>{" "}
                      <span className="font-medium text-emerald-700">
                        {similarityPct}%
                      </span>
                      <span className="text-slate-400 text-xs ml-1">
                        ({result.similarity?.toFixed(4)})
                      </span>
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-slate-700">
                <i className="bi bi-person-x text-xl"></i>
                <span className="font-semibold">
                  {result.message?.toLowerCase().includes("no face") ||
                  result.message?.toLowerCase().includes("multiple")
                    ? "Cannot recognize"
                    : "Unknown person"}
                </span>
              </div>
              <p className="text-sm text-slate-600">{result.message}</p>
              {similarityPct != null && (
                <p className="text-sm text-slate-500">
                  Best similarity: {similarityPct}% ({result.similarity?.toFixed(4)}) —
                  below threshold
                </p>
              )}
            </div>
          )}
        </div>
      )}

      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-slate-600 space-y-1">
        <p className="font-medium text-slate-700">Tips</p>
        <ul className="list-disc list-inside space-y-0.5">
          <li>Only one face should be in the frame</li>
          <li>Use similar lighting to the registration photo</li>
          <li>Inactive students and students without a registered face are ignored</li>
          <li>This page only identifies students — it does not mark attendance</li>
        </ul>
      </div>
    </div>
  );
}