const STATUS_TONE: Record<string, string> = {
  New: "bg-gray-100 text-gray-700",
  Active: "bg-blue-100 text-blue-800",
  Interested: "bg-green-100 text-green-800",
  "Follow-up Required": "bg-amber-100 text-amber-800",
  Negotiating: "bg-purple-100 text-purple-800",
  Converted: "bg-emerald-600 text-white",
  "Not Interested": "bg-red-100 text-red-700",
  Inactive: "bg-gray-200 text-gray-500",
};

export function StatusBadge({ status }: { status: string }) {
  return <span className={`chip ${STATUS_TONE[status] ?? ""}`}>{status}</span>;
}

const DELIVERY_TONE: Record<string, string> = {
  Delivered: "bg-blue-100 text-blue-800",
  Read: "bg-green-100 text-green-800",
  "Not delivered": "bg-red-100 text-red-700",
};

export function DeliveryBadge({ status, stopped }: { status: string; stopped?: boolean }) {
  if (stopped) return <span className="chip bg-red-600 text-white">Stopped</span>;
  if (!DELIVERY_TONE[status]) return null;
  return <span className={`chip ${DELIVERY_TONE[status]}`}>{status}</span>;
}
