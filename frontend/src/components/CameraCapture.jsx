import { useRef, useState, useEffect, useCallback } from "react";

/**
 * Reusable webcam capture component.
 *
 * Props:
 *   onCapture(blob) – called with a JPEG Blob when the user captures a frame
 *   disabled        – disable controls while parent is busy
 */
export default function CameraCapture({ onCapture, disabled = false }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const [cameraOn, setCameraOn] = useState(false);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);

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

  const startCamera = async () => {
    setError("");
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
        {!cameraOn && (
          <div className="text-center text-slate-400 p-6">
            <i className="bi bi-camera-video text-4xl block mb-2"></i>
            <p className="text-sm">Camera is off</p>
          </div>
        )}
        {/* Hidden canvas used for capture */}
        <canvas ref={canvasRef} className="hidden" />
      </div>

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