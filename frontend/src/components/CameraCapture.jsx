import { useRef, useState, useEffect, useCallback } from "react";

function getFaceBoxStyle(bbox, frameWidth, frameHeight, video) {
  if (
    !video ||
    !frameWidth ||
    !frameHeight ||
    !video.clientWidth ||
    !video.clientHeight ||
    !Array.isArray(bbox) ||
    bbox.length !== 4
  ) {
    return null;
  }

  const [x1, y1, x2, y2] = bbox;
  const scale = Math.max(
    video.clientWidth / frameWidth,
    video.clientHeight / frameHeight
  );
  const cropX = (frameWidth * scale - video.clientWidth) / 2;
  const cropY = (frameHeight * scale - video.clientHeight) / 2;
  const left = Math.max(0, (x1 * scale - cropX) / video.clientWidth);
  const top = Math.max(0, (y1 * scale - cropY) / video.clientHeight);
  const right = Math.min(1, (x2 * scale - cropX) / video.clientWidth);
  const bottom = Math.min(1, (y2 * scale - cropY) / video.clientHeight);

  if (right <= left || bottom <= top) return null;
  return {
    left: `${left * 100}%`,
    top: `${top * 100}%`,
    width: `${(right - left) * 100}%`,
    height: `${(bottom - top) * 100}%`,
  };
}

/**
 * Reusable webcam capture component.
 *
 * Props:
 *   onCapture(blob) – called with a JPEG Blob when the user captures a frame
 *   disabled        – disable controls while parent is busy
 *   onFaceDetection – optional async callback to detect faces in sampled frames
 */
export default function CameraCapture({
  onCapture,
  onFaceDetection,
  onDetectionResult,
  disabled = false,
}) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const detectionCanvasRef = useRef(null);
  const streamRef = useRef(null);

  const [cameraOn, setCameraOn] = useState(false);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const [detection, setDetection] = useState({
    width: 0,
    height: 0,
    faces: [],
    checked: false,
  });
  const [detectionError, setDetectionError] = useState("");

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOn(false);
  }, []);

  // Clean up when component unmounts
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    if (!cameraOn || !onFaceDetection) return undefined;

    let cancelled = false;
    let detecting = false;
    let detectionFailed = false;
    let controller;

    const detectFrame = async () => {
      const video = videoRef.current;
      const canvas = detectionCanvasRef.current;
      if (!video || !canvas || !video.videoWidth || detecting || detectionFailed) {
        return;
      }

      detecting = true;
      controller = new AbortController();
      try {
        const scale = Math.min(1, 480 / video.videoWidth);
        const width = Math.round(video.videoWidth * scale);
        const height = Math.round(video.videoHeight * scale);
        canvas.width = width;
        canvas.height = height;

        const context = canvas.getContext("2d");
        if (!context) throw new Error("Could not prepare a frame for detection.");
        context.drawImage(video, 0, 0, width, height);
        const blob = await new Promise((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", 0.75)
        );
        if (!blob) throw new Error("Could not prepare a frame for detection.");

        const result = await onFaceDetection(blob, controller.signal);
        if (cancelled) return;
        const faces = result.faces || [];
        setDetection({
          width: result.width,
          height: result.height,
          faces: faces.map((face) => ({
            ...face,
            style: getFaceBoxStyle(
              face.bbox,
              result.width,
              result.height,
              videoRef.current
            ),
          })),
          checked: true,
        });
        if (onDetectionResult) onDetectionResult(result);
        setDetectionError("");
      } catch (err) {
        if (cancelled || err.name === "AbortError" || err.code === "ERR_CANCELED") {
          return;
        }
        detectionFailed = true;
        const detail = err.response?.data?.detail;
        setDetectionError(
          (Array.isArray(detail) ? detail.map((item) => item.msg).join(", ") : detail) ||
            err.message ||
            "Live face detection failed."
        );
      } finally {
        detecting = false;
      }
    };

    detectFrame();
    const timer = window.setInterval(detectFrame, 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      controller?.abort();
    };
  }, [cameraOn, onFaceDetection, onDetectionResult]);

  const startCamera = async () => {
    setError("");
    setDetectionError("");
    setDetection({ width: 0, height: 0, faces: [], checked: false });
    setStarting(true);
    try {
      // Prefer front camera when available
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOn(true);
    } catch (err) {
      console.error(err);
      if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
        setError("Camera permission denied. Please allow camera access and try again.");
      } else if (err.name === "NotFoundError") {
        setError("No camera found on this device.");
      } else {
        setError("Could not start camera: " + (err.message || "Unknown error"));
      }
      setCameraOn(false);
    } finally {
      setStarting(false);
    }
  };

  const captureFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !cameraOn) return;

    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) {
      setError("Camera not ready yet. Wait a moment and try again.");
      return;
    }

    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, w, h);

    canvas.toBlob(
      (blob) => {
        if (blob && onCapture) {
          onCapture(blob);
        }
      },
      "image/jpeg",
      0.92
    );
  };

  return (
    <div className="space-y-3">
      <div className="relative bg-slate-900 rounded-xl overflow-hidden aspect-video flex items-center justify-center">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`w-full h-full object-cover ${cameraOn ? "block" : "hidden"}`}
        />
        {cameraOn &&
          detection.faces.map((face, index) => {
            return face.style ? (
              <div
                key={index}
                aria-label="Detected face"
                className={`pointer-events-none absolute rounded-md border-2 shadow-[0_0_0_1px_rgba(0,0,0,0.3)] ${
                  face.recognition_status === "recognized"
                    ? "border-emerald-400"
                    : "border-amber-400"
                }`}
                style={face.style}
              >
                {(face.student_name || face.recognition_status === "unknown") && (
                  <span className="absolute left-0 -top-6 whitespace-nowrap rounded bg-slate-950/80 px-1.5 py-0.5 text-[10px] font-medium text-white">
                    {face.student_name ||
                      (face.recognition_status === "unknown" ? "Unknown" : "")}
                  </span>
                )}
              </div>
            ) : null;
          })}
        {!cameraOn && (
          <div className="text-center text-slate-400 p-6">
            <i className="bi bi-camera-video text-4xl block mb-2"></i>
            <p className="text-sm">Camera is off</p>
          </div>
        )}
        {/* Hidden canvas used for capture */}
        <canvas ref={canvasRef} className="hidden" />
        <canvas ref={detectionCanvasRef} className="hidden" />
      </div>

      {cameraOn && onFaceDetection && (
        <p className="text-xs text-slate-500" role="status">
          {detectionError ||
            (detection.faces.length === 1
              ? "1 face detected"
              : detection.faces.length > 1
              ? `${detection.faces.length} faces detected`
              : detection.checked
              ? "No face detected. Center your face in the camera."
              : "Looking for a face…")}
        </p>
      )}

      {error && (
        <div className="flex items-start gap-2 text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
          <i className="bi bi-exclamation-circle mt-0.5"></i>
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {!cameraOn ? (
          <button
            type="button"
            onClick={startCamera}
            disabled={disabled || starting}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg transition-colors"
          >
            {starting ? (
              <i className="bi bi-arrow-repeat animate-spin"></i>
            ) : (
              <i className="bi bi-camera-video"></i>
            )}
            {starting ? "Starting…" : "Start Camera"}
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={captureFrame}
              disabled={disabled}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-lg transition-colors"
            >
              <i className="bi bi-camera"></i>
              Capture Face
            </button>
            <button
              type="button"
              onClick={stopCamera}
              disabled={disabled}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors"
            >
              <i className="bi bi-camera-video-off"></i>
              Stop Camera
            </button>
          </>
        )}
      </div>
    </div>
  );
}