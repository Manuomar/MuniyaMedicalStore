"use client";
import { useState } from "react";
import { XCircle, AlertTriangle } from "lucide-react";

/**
 * Allows online customers to self-cancel their own Pending / Awaiting Rx order.
 * Stock is restored atomically on the server and logged in the order timeline.
 */
export default function CancelOrderButton({ orderId, invoiceNo }) {
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submitCancel() {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/orders/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: orderId, reason }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(j.error || "Could not cancel order.");
      } else {
        location.reload();
      }
    } catch {
      setError("Network error. Please try again.");
    }
    setBusy(false);
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50"
      >
        <XCircle className="h-3.5 w-3.5" /> Cancel Order
      </button>
    );
  }

  return (
    <div className="w-full space-y-2 rounded-xl border border-red-200 bg-red-50/70 p-3 text-xs sm:w-auto sm:min-w-[290px]">
      <div className="flex items-center gap-1.5 font-bold text-red-900">
        <AlertTriangle className="h-3.5 w-3.5" /> Cancel {invoiceNo || "this order"}?
      </div>
      <input
        maxLength={160}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Reason (optional, e.g. Ordered by mistake)"
        className="w-full rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs focus:border-red-400"
      />
      {error && <p className="text-[11px] font-medium text-red-700">{error}</p>}
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            setConfirming(false);
            setError("");
          }}
          className="rounded-full border border-gray-200 bg-white px-3 py-1 font-semibold text-gray-700 hover:bg-gray-50"
        >
          Keep Order
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={submitCancel}
          className="rounded-full bg-red-600 px-3.5 py-1 font-semibold text-white hover:bg-red-700 disabled:opacity-60"
        >
          {busy ? "Cancelling..." : "Confirm Cancel"}
        </button>
      </div>
    </div>
  );
}
