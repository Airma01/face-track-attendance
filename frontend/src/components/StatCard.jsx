export default function StatCard({ title, value, icon, color = "blue", loading = false }) {
  const colors = {
    blue: "bg-blue-50 text-blue-600",
    green: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
    purple: "bg-purple-50 text-purple-600",
    red: "bg-red-50 text-red-600",
    slate: "bg-slate-100 text-slate-600",
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          {loading ? (
            <div className="mt-2 h-8 w-16 bg-slate-200 rounded animate-pulse" />
          ) : (
            <p className="mt-1 text-2xl font-bold text-slate-800">{value}</p>
          )}
        </div>
        <div className={`w-11 h-11 rounded-lg flex items-center justify-center ${colors[color] || colors.blue}`}>
          <i className={`bi ${icon} text-xl`}></i>
        </div>
      </div>
    </div>
  );
}