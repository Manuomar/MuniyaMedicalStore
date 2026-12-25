"use client";
import { Check, XCircle, Clock } from "lucide-react";
import { formatDateIN } from "../../lib/validate";

export default function OrderTracker({ order, compact = false }) {
  const status = order?.status || "Pending";
  const cancelled = status === "Cancelled";
  const rxNeeded = Boolean(order?.rxRequired);

  const steps = rxNeeded
    ? [
        { key: "placed", label: "Placed", done: true },
        { key: "rx", label: "Rx Verified", done: order?.rxStatus === "Verified" },
        { key: "Processing", label: "Packed", done: ["Processing", "Out for Delivery", "Delivered"].includes(status) },
        { key: "Out for Delivery", label: "On the Way", done: ["Out for Delivery", "Delivered"].includes(status) },
        { key: "Delivered", label: "Delivered", done: status === "Delivered" },
      ]
    : [
        { key: "placed", label: "Placed", done: true },
        { key: "Processing", label: "Packed", done: ["Processing", "Out for Delivery", "Delivered"].includes(status) },
        { key: "Out for Delivery", label: "On the Way", done: ["Out for Delivery", "Delivered"].includes(status) },
        { key: "Delivered", label: "Delivered", done: status === "Delivered" },
      ];

  const history = Array.isArray(order?.trackingHistory) ? order.trackingHistory : [];

  if (cancelled) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
        <XCircle className="h-4 w-4 shrink-0" />
        <span>
          Order Cancelled
          {order?.trackingNote ? ` — ${order.trackingNote}` : ""}
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Progress Steps */}
      <div className="flex items-center justify-between gap-1">
        {steps.map((step, i) => {
          const isLast = i === steps.length - 1;
          const prevDone = i === 0 || steps[i - 1].done;
          return (
            <div key={step.key} className="flex flex-1 items-center last:flex-none">
              <div className="flex flex-col items-center gap-1">
                <div
                  className={`flex h-6 w-6 items-center justify-center rounded-full border text-[10px] font-bold transition ${
                    step.done
                      ? "border-forest bg-forest text-white"
                      : prevDone
                        ? "border-forest bg-white text-forest"
                        : "border-gray-300 bg-gray-50 text-gray-400"
                  }`}
                >
                  {step.done ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : i + 1}
                </div>
                <span
                  className={`whitespace-nowrap text-[10px] font-medium ${
                    step.done ? "text-gray-900" : "text-gray-400"
                  }`}
                >
                  {step.label}
                </span>
              </div>
              {!isLast && (
                <div
                  className={`mx-1 mb-4 h-0.5 flex-1 rounded-full ${
                    step.done ? "bg-forest" : "bg-gray-200"
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Latest Tracking Note or Full History */}
      {compact ? (
        order?.trackingNote && (
          <p className="inline-flex items-center gap-1.5 text-[11px] text-gray-600">
            <Clock className="h-3 w-3 shrink-0 text-forest" />
            <span>{order.trackingNote}</span>
          </p>
        )
      ) : (
        history.length > 0 && (
          <ul className="space-y-1.5 border-t border-gray-100 pt-2.5 text-[11px]">
            {[...history].reverse().slice(0, 5).map((ev, idx) => (
              <li key={idx} className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="font-semibold text-gray-900">{ev.status}</span>
                  {ev.note && <span className="text-gray-600"> — {ev.note}</span>}
                </div>
                <span className="text-gray-400 tabular-nums">
                  {formatDateIN(ev.at, true)}{ev.by ? ` · ${ev.by}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}
