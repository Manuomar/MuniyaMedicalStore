"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Download,
  FileText,
  Receipt,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowRight,
  Ban,
} from "lucide-react";
import AdminShell from "../../../components/admin/AdminShell";
import OrderTracker from "../../../components/OrderTracker";
import OrderItemsEditor from "../../../components/admin/OrderItemsEditor";
import { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } from "../../../../lib/constants";
import { formatDateIN, formatINR } from "../../../../lib/validate";

const NEXT_STEP = {
  Pending: { status: "Processing", label: "Start Packing" },
  "Awaiting Rx": { status: "Processing", label: "Move to Processing" },
  Processing: { status: "Out for Delivery", label: "Dispatch Order" },
  "Out for Delivery": { status: "Delivered", label: "Mark Delivered" },
};

export default function OrderDetailPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [settings, setSettings] = useState({});
  const [status, setStatus] = useState("");
  const [note, setNote] = useState("");
  const [payMethod, setPayMethod] = useState("Cash");
  const [payStatus, setPayStatus] = useState("Paid");
  const [payRef, setPayRef] = useState("");
  const [rxNote, setRxNote] = useState("");
  const [verifiedBy, setVerifiedBy] = useState("");
  const [batches, setBatches] = useState([]);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [oRes, sRes] = await Promise.all([
      fetch(`/api/admin/order?id=${id}`),
      fetch("/api/admin/settings"),
    ]);
    if (oRes.status === 401) return (location.href = "/admin/login");
    const st = sRes.ok ? await sRes.json() : {};
    setSettings(st);
    if (oRes.ok) {
      const o = await oRes.json();
      setOrder(o);
      setStatus(o.status);
      setPayMethod(o.paymentMethod || "COD");
      setPayStatus(o.paymentStatus || (o.source === "POS" ? "Paid" : "Pending"));
      setPayRef(o.paymentRef || "");
      setRxNote(o.rxNote || "");
      setVerifiedBy(o.rxVerifiedBy || st?.pharmacists?.[0]?.name || "");
      setBatches(
        (o.items || []).map((i) => ({
          pid: i.pid,
          name: i.name,
          batchNo: i.batchNo || "",
          expiryDate: i.expiryDate || "",
        }))
      );
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function updateStatus(nextStatus) {
    setMsg({ type: "", text: "" });
    const r = await fetch("/api/admin/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: nextStatus, note }),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      setNote("");
      setMsg({ type: "success", text: `Order updated to ${nextStatus}.` });
      await load();
    } else {
      setMsg({ type: "error", text: j.error || "Could not update order." });
    }
  }

  async function updatePayment() {
    setMsg({ type: "", text: "" });
    const r = await fetch("/api/admin/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        action: "payment",
        paymentMethod: payMethod,
        paymentStatus: payStatus,
        paymentRef: payRef,
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      setMsg({ type: "success", text: `Payment updated to ${payMethod} (${payStatus}).` });
      await load();
    } else {
      setMsg({ type: "error", text: j.error || "Could not update payment." });
    }
  }

  async function submitRx(rxStatus) {
    setMsg({ type: "", text: "" });
    const r = await fetch("/api/admin/rx-verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, rxStatus, rxNote, verifiedBy, itemBatches: batches }),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      setMsg({
        type: "success",
        text: `Prescription marked ${rxStatus}${j.h1Added ? ` (+${j.h1Added} Schedule H1 entry added)` : ""}.`,
      });
      await load();
    } else {
      setMsg({ type: "error", text: j.error || "Could not verify prescription." });
    }
  }

  if (loading) {
    return (
      <AdminShell title="Order Details">
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-sm text-gray-500">Loading order...</div>
      </AdminShell>
    );
  }
  if (!order) {
    return (
      <AdminShell title="Order Not Found">
        <Link href="/admin/orders" className="text-sm font-semibold text-forest underline">← Back to Orders</Link>
      </AdminShell>
    );
  }

  const next = NEXT_STEP[order.status];

  return (
    <AdminShell
      title={`Order ${order.invoiceNo || order._id.slice(-8)}`}
      subtitle={`${order.source === "POS" ? "Counter Sale (POS)" : "Online Order"} · ${formatDateIN(order.createdAt, true)}`}
      actions={
        <>
          <Link href="/admin/orders" className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50">
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </Link>
          <Link href={`/receipt/${order._id}?format=thermal`} target="_blank" className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-50">
            <Receipt className="h-3.5 w-3.5" /> Thermal Slip
          </Link>
          <Link href={`/receipt/${order._id}?format=a4`} target="_blank" className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-3.5 py-2 text-xs font-semibold text-white hover:bg-forest-light">
            <FileText className="h-3.5 w-3.5" /> A4 Tax Invoice
          </Link>
          {order.status !== "Cancelled" && (
            <button
              type="button"
              onClick={async () => {
                const reason = window.prompt(
                  `Disable / Cancel order ${order.invoiceNo || order._id.slice(-8)}?\nStock will be restored automatically.\n\nOptional reason:`,
                  "Cancelled by admin"
                );
                if (reason === null) return;
                setMsg({ type: "", text: "" });
                const r = await fetch("/api/admin/orders", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    id,
                    status: "Cancelled",
                    note: reason.trim() || "Disabled / cancelled by admin",
                  }),
                });
                const j = await r.json().catch(() => ({}));
                if (r.ok) {
                  setMsg({ type: "success", text: "Order cancelled / disabled. Stock restored automatically." });
                  await load();
                } else {
                  setMsg({ type: "error", text: j.error || "Could not cancel order." });
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-red-50 hover:border-red-300 hover:text-red-700"
            >
              <Ban className="h-3.5 w-3.5" /> Disable / Cancel
            </button>
          )}
          {/* Hard delete commented out — preserve all orders & cancelled history for GST Table 13 & audit
          {order.status === "Cancelled" && (
            <button
              type="button"
              onClick={async () => {
                if (!confirm("Delete this cancelled order permanently?")) return;
                const r = await fetch("/api/admin/orders", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ id, remove: true }),
                });
                const j = await r.json().catch(() => ({}));
                if (r.ok) location.href = "/admin/orders";
                else setMsg({ type: "error", text: j.error || "Could not delete order." });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </button>
          )}
          */}
        </>
      }
    >
      {msg.text && (
        <div role="status" className={`flex items-center gap-2 rounded-lg border p-3.5 text-sm font-medium ${msg.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-800"}`}>
          {msg.type === "success" ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
          {msg.text}
        </div>
      )}

      {/* Tracking Card */}
      <section className="rounded-xl border border-gray-200 bg-white p-6 space-y-5">
        <h2 className="text-sm font-bold uppercase tracking-wide text-gray-700">Order Tracking &amp; Status</h2>
        <OrderTracker order={order} />

        {order.status !== "Cancelled" && (
          <div className="flex flex-col gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:items-center">
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add tracking note (e.g. Dispatched via Rahul, ETA 25 min)"
              className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm"
            />
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold"
            >
              {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button
              type="button"
              onClick={() => updateStatus(status)}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-50"
            >
              Update Status
            </button>
            {next && (
              <button
                type="button"
                onClick={() => updateStatus(next.status)}
                className="inline-flex items-center gap-1 rounded-lg bg-forest px-4 py-2 text-xs font-semibold text-white hover:bg-forest-light"
              >
                {next.label} <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Customer Info */}
        <section className="rounded-xl border border-gray-200 bg-white p-6 space-y-2 text-sm">
          <h2 className="text-sm font-bold uppercase tracking-wide text-gray-700">Customer Details</h2>
          <div className="font-bold text-gray-900">{order.name}</div>
          <div className="text-gray-600">{order.phone || "—"} · {order.email}</div>
          <div className="text-gray-600">{order.address}</div>
          {order.prescriberName && (
            <div className="border-t border-gray-100 pt-2 text-xs text-amber-900">
              <strong>Prescriber:</strong> {order.prescriberName}{order.prescriberAddress ? ` · ${order.prescriberAddress}` : ""}
            </div>
          )}
        </section>

        {/* Bill Summary */}
        <section className="rounded-xl border border-gray-200 bg-white p-6 space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wide text-gray-700">Payment Summary</h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                (order.paymentStatus || (order.source === "POS" ? "Paid" : "Pending")) === "Paid"
                  ? "bg-emerald-50 text-emerald-800"
                  : "bg-amber-50 text-amber-800"
              }`}
            >
              {order.paymentStatus || (order.source === "POS" ? "Paid" : "Pending")}
            </span>
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-gray-600 tabular-nums"><span>Subtotal (incl. GST)</span><span>{formatINR(order.subtotal ?? order.total)}</span></div>
            {Number(order.discount || 0) > 0 && (
              <div className="flex justify-between text-emerald-700 tabular-nums"><span>Discount</span><span>-{formatINR(order.discount)}</span></div>
            )}
            <div className="flex justify-between text-gray-600 tabular-nums"><span>Delivery Charge</span><span>{formatINR(order.deliveryFee ?? 0)}</span></div>
            <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-bold text-gray-900 tabular-nums"><span>Total ({order.paymentMethod || "COD"})</span><span>{formatINR(order.total)}</span></div>
            {order.paymentMethod === "Cash" && Number(order.cashReceived || 0) > 0 && (
              <div className="flex justify-between text-[11px] text-gray-600 tabular-nums">
                <span>Cash Received: {formatINR(order.cashReceived)}</span>
                <span>Change: {formatINR(order.changeReturned || 0)}</span>
              </div>
            )}
            {order.paymentRef && (
              <div className="text-[11px] text-gray-600">
                UTR / Ref: <span className="font-mono font-semibold text-gray-900">{order.paymentRef}</span>
              </div>
            )}
          </div>

          {order.status !== "Cancelled" && (
            <div className="space-y-2 border-t border-gray-100 pt-3">
              <div className="text-[11px] font-semibold text-gray-600">Update Payment Collection</div>
              <div className="grid grid-cols-2 gap-2">
                <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold">
                  {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
                <select value={payStatus} onChange={(e) => setPayStatus(e.target.value)} className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold">
                  {PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              {(payMethod === "UPI" || payMethod === "Card") && (
                <input
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="UTR / Transaction Ref (Optional)"
                  className="w-full rounded-lg border border-gray-200 px-2.5 py-1.5 font-mono text-xs"
                />
              )}
              <button
                type="button"
                onClick={updatePayment}
                className="w-full rounded-lg bg-forest py-2 text-xs font-semibold text-white hover:bg-forest-light"
              >
                Save Payment Status
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Edit Bill / Returns & Add Items */}
      <OrderItemsEditor
        order={order}
        onSaved={async (summary) => {
          setMsg({ type: "success", text: summary });
          await load();
        }}
      />

      {/* Rx Verification & Batch Confirmation */}
      <section className="rounded-xl border border-gray-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-gray-700">
            Items, Batch Numbers &amp; Prescription Verification
          </h2>
          {order.rxFile?.id && (
            <a href={`/api/admin/rx?id=${order._id}`} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-50">
              <Download className="h-3.5 w-3.5" /> Download Prescription
            </a>
          )}
        </div>

        {order.rxFile?.id && order.rxFile?.type?.startsWith("image/") && (
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-gray-50 p-2">
            <img src={`/api/admin/rx?id=${order._id}&inline=1`} alt="Uploaded prescription" className="max-h-96 w-full object-contain" />
          </div>
        )}

        <div className="space-y-2">
          {batches.map((b, idx) => (
            <div key={b.pid} className="grid gap-2 rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs sm:grid-cols-3">
              <div className="self-center font-semibold text-gray-900">{b.name}</div>
              <input placeholder="Batch No" value={b.batchNo} onChange={(e) => { const n = [...batches]; n[idx].batchNo = e.target.value.toUpperCase(); setBatches(n); }} className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5" />
              <input placeholder="Expiry YYYY-MM" value={b.expiryDate} onChange={(e) => { const n = [...batches]; n[idx].expiryDate = e.target.value; setBatches(n); }} className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5" />
            </div>
          ))}
        </div>

        <div className="grid gap-3 text-xs sm:grid-cols-2">
          <label className="space-y-1 font-semibold text-gray-800">
            Verifying Registered Pharmacist
            <input value={verifiedBy} onChange={(e) => setVerifiedBy(e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
          </label>
          <label className="space-y-1 font-semibold text-gray-800">
            Pharmacist Note (Visible to customer)
            <input value={rxNote} onChange={(e) => setRxNote(e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
          </label>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={() => submitRx("Rejected")} className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-xs font-semibold text-red-800 hover:bg-red-100">
            <XCircle className="h-4 w-4" /> Reject Rx
          </button>
          <button type="button" onClick={() => submitRx("Verified")} className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-5 py-2 text-xs font-semibold text-white hover:bg-forest-light">
            <CheckCircle2 className="h-4 w-4" /> Save Batches &amp; Verify Rx
          </button>
        </div>
      </section>
    </AdminShell>
  );
}
