import { useEffect } from "react";

export default function Toast({ message, type = "success", onClose, duration = 3500 }) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onClose, duration);
    return () => clearTimeout(timer);
  }, [message, duration, onClose]);

  if (!message) return null;

  const bg =
    type === "success"
      ? "bg-emerald-600"
      : type === "error"
      ? "bg-red-600"
      : type === "warning"
      ? "bg-amber-500"
      : "bg-blue-600";

  const icon =
    type === "success"
      ? "bi-check-circle"
      : type === "error"
      ? "bi-x-circle"
      : type === "warning"
      ? "bi-exclamation-triangle"
      : "bi-info-circle";

  return (
    <div className="fixed top-4 right-4 z-[100]">
      <div
        className={`${bg} text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 min-w-[280px] max-w-sm`}
      >
        <i className={`bi ${icon} text-lg`}></i>
        <p className="flex-1 text-sm font-medium">{message}</p>
        <button
          onClick={onClose}
          className="text-white/80 hover:text-white transition-colors"
          aria-label="Close"
        >
          <i className="bi bi-x-lg"></i>
        </button>
      </div>
    </div>
  );
}