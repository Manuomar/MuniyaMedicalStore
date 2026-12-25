"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Download,
  FileText,
  ShieldCheck,
  X,
  CheckCircle2,
  XCircle,
  Eye,
  Search,
  ArrowRight,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import OrderTracker from "../OrderTracker";
import { ORDER_STATUSES } from "../../../lib/constants";
import { formatDateIN, formatINR } from "../../../lib/validate";

const NEXT_STEP = {
  Pending: { status: "Processing", label: "Start Packing" },
  "Awaiting Rx": { status: "Processing", label: "Move to Processing" },
  Processing: { status: "Out for Delivery", label: "Dispatch Order" },
  "Out for Delivery": { status: "Delivered", label: "Mark Delivered" },
};

const STATUS_BADGE = {
  Pending: "bg-amber-50 text-amber-800 border-amber-200",
  "Awaiting Rx": "bg-orange-50 text-orange-800 border-orange-200",
  Processing: "bg-blue-50 text-blue-800 border-blue-200",
  "Out for Delivery": "bg-indigo-50 text-indigo-800 border-indigo-200",
  Delivered: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Cancelled: "bg-gray-100 text-gray-600 border-gray-200",
};

export default function OrdersTab({ orders = [], settings, post }) {
  const [filter, setFilter] = useState("All");
  const [q, setQ] = useState("");
  const [notes, setNotes] = useState({});
  const [expanded, setExpanded] = useState({});

  const [rxModal, setRxModal] = useState(null);
  const [rxNote, setRxNote] = useState("");
  const [verifiedBy, setVerifiedBy] = useState("");
  const [batches, setBatches] = useState([]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter !== "All" && o.status !== filter) return false;
      if (!s) return true;
      return `${o.invoiceNo || ""} ${o.name || ""} ${o.phone || ""} ${o.email || ""}`
        .toLowerCase()
        .includes(s);
    });
  }, [orders, filter, q]);

  function openVerify(o) {
    setRxModal(o);
    setRxNote(o.rxNote || "");
    setVerifiedBy(o.rxVerifiedBy || settings?.pharmacists?.[0]?.name || "");
    setBatches(
      (o.items || []).map((i) => ({
        pid: i.pid,
        name: i.name,
        batchNo: i.batchNo || "",
        expiryDate: i.expiryDate || "",
      }))
    );
  }

  async function submitRxDecision(rxStatus) {
    if (!rxModal) return;
    const ok = await post(
      "rx-verify",
      { id: rxModal._id, rxStatus, rxNote, verifiedBy, itemBatches: batches },
      `Prescription marked ${rxStatus}${rxStatus === "Verified" ? " (H1 items auto-added to Register)" : ""}.`
    );
    if (ok) setRxModal(null);
  }

  async function updateStatus(o, status) {
    const note = (notes[o._id] || "").trim();
    const ok = await post("orders", { id: o._id, status, note }, `Order updated to ${status}.`);
    if (ok) {
      setNotes((prev) => ({ ...prev, [o._id]: "" }));
    }
  }

  return (
    <div className="space-y-4">
      {/* Search & Status Filters */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 md:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search invoice, customer, phone, email..."
            className="w-full rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-forest"
          />
        </div>
        <a
          href="/api/admin/export-orders"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-50"
        >
          <Download className="h-3.5 w-3.5" /> Export Orders CSV
        </a>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {["All", ...ORDER_STATUSES].map((s) => {
          const count = s === "All" ? orders.length : orders.filter((o) => o.status === s).length;
          return (
            <button
              key={s}
              type="button"
              onClick={() => setFilter(s)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                filter === s
                  ? "border-forest bg-forest text-white"
                  : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
              }`}
            >
              {s} <span className="opacity-75 tabular-nums">({count})</span>
            </button>
          );
        })}
      </div>

      {!filtered.length ? (
        <div className="rounded-xl border border-dashed border-gray-200 bg-white p-10 text-center text-sm text-gray-500">
          No orders match this filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((o) => {
            const next = NEXT_STEP[o.status];
            const isExpanded = Boolean(expanded[o._id]);
            return (
              <article
                key={o._id}
                className="space-y-4 rounded-xl border border-gray-200 bg-white p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-gray-900">
                        {o.invoiceNo || o._id.slice(-8)}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          STATUS_BADGE[o.status] || "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {o.status}
                      </span>
                      {o.rxRequired && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            o.rxStatus === "Verified"
                              ? "bg-emerald-50 text-emerald-800"
                              : o.rxStatus === "Rejected"
                                ? "bg-red-50 text-red-800"
                                : "bg-amber-100 text-amber-900"
                          }`}
                        >
                          Rx: {o.rxStatus || "Pending"}
                        </span>
                      )}
                      <span className="text-[11px] text-gray-500">
                        {formatDateIN(o.createdAt, true)}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-gray-900">
                      {o.name} · {o.phone}{" "}
                      <span className="font-normal text-gray-500">({o.email})</span>
                    </div>
                    <div className="text-xs text-gray-600">{o.address}</div>
                    {o.prescriberName && (
                      <div className="text-xs text-amber-900">
                        Prescriber: <strong>{o.prescriberName}</strong>
                        {o.prescriberAddress ? ` · ${o.prescriberAddress}` : ""}
                      </div>
                    )}
                  </div>

                  <div className="text-right">
                    <div className="text-xl font-bold text-gray-900 tabular-nums">
                      {formatINR(o.total)}
                    </div>
                    <div className="text-[11px] text-gray-500">{o.paymentMethod || "COD"}</div>
                  </div>
                </div>

                {/* Live Tracking Progress Bar */}
                <div className="rounded-lg border border-gray-100 bg-gray-50/70 p-3.5">
                  <OrderTracker order={o} compact={!isExpanded} />
                  <button
                    type="button"
                    onClick={() => setExpanded((p) => ({ ...p, [o._id]: !p[o._id] }))}
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-forest hover:underline"
                  >
                    {isExpanded ? (
                      <>
                        Hide tracking log <ChevronUp className="h-3 w-3" />
                      </>
                    ) : (
                      <>
                        View tracking log ({(o.trackingHistory || []).length}) <ChevronDown className="h-3 w-3" />
                      </>
                    )}
                  </button>
                </div>

                {/* Line Items */}
                <div className="space-y-1 rounded-lg border border-gray-100 bg-white p-3 text-xs">
                  {(o.items || []).map((i, idx) => (
                    <div key={idx} className="flex flex-wrap justify-between gap-2">
                      <span>
                        <strong className="text-gray-900">{i.name}</strong> × {i.qty}{" "}
                        {i.schedule && i.schedule !== "OTC" && (
                          <span className="font-semibold text-red-700">[{i.schedule}]</span>
                        )}
                      </span>
                      <span className="text-gray-500 tabular-nums">
                        Batch: {i.batchNo || "—"} · Exp: {i.expiryDate || "—"} ·{" "}
                        {formatINR(i.price * i.qty)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Tracking Update Controls */}
                {o.status !== "Cancelled" && (
                  <div className="flex flex-col gap-2 border-t border-gray-100 pt-3 sm:flex-row sm:items-center">
                    <input
                      value={notes[o._id] || ""}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [o._id]: e.target.value }))}
                      placeholder="Optional tracking note (e.g. Dispatched with Rahul, ETA 30 min)"
                      className="flex-1 rounded-lg border border-gray-200 px-3 py-1.5 text-xs focus:border-forest"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Order status"
                        value={o.status}
                        onChange={(e) => updateStatus(o, e.target.value)}
                        className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-800"
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      {next && !(o.rxRequired && o.rxStatus !== "Verified" && o.status === "Awaiting Rx") && (
                        <button
                          type="button"
                          onClick={() => updateStatus(o, next.status)}
                          className="inline-flex items-center gap-1 rounded-lg bg-forest px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-light"
                        >
                          {next.label} <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Secondary Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/receipt/${o._id}`}
                    target="_blank"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-50"
                  >
                    <FileText className="h-3.5 w-3.5" /> Invoice / Cash Memo
                  </Link>
                  {o.rxFile?.id && (
                    <a
                      href={`/api/admin/rx?id=${o._id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-50"
                    >
                      <Download className="h-3.5 w-3.5" /> Download Rx
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => openVerify(o)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-forest bg-white px-3 py-1.5 text-xs font-semibold text-forest hover:bg-gold-soft"
                  >
                    {o.rxRequired ? (
                      <ShieldCheck className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                    {o.rxRequired ? "Verify Rx & Batches" : "Update Batches"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Rx Verification & Batch Modal */}
      {rxModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={() => setRxModal(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-xl font-bold text-gray-900">
                  Pharmacist Verification &amp; Batch Check
                </h3>
                <p className="text-xs text-gray-500">
                  Invoice {rxModal.invoiceNo} · {rxModal.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRxModal(null)}
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {rxModal.rxFile?.id && rxModal.rxFile?.type?.startsWith("image/") && (
              <div className="overflow-hidden rounded-xl border border-gray-200 bg-gray-50 p-2">
                <img
                  src={`/api/admin/rx?id=${rxModal._id}&inline=1`}
                  alt="Customer prescription"
                  className="max-h-72 w-full object-contain"
                />
              </div>
            )}
            {rxModal.rxFile?.id && rxModal.rxFile?.type === "application/pdf" && (
              <a
                href={`/api/admin/rx?id=${rxModal._id}`}
                className="inline-flex items-center gap-2 rounded-lg bg-gold-soft px-4 py-2 text-xs font-semibold text-forest"
              >
                <Download className="h-4 w-4" /> Download Prescription PDF
              </a>
            )}

            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wide text-gray-700">
                Confirm Batch &amp; Expiry (Rule 65(3))
              </div>
              {batches.map((b, idx) => (
                <div
                  key={b.pid}
                  className="grid gap-2 rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs sm:grid-cols-3"
                >
                  <div className="self-center font-semibold text-gray-900">{b.name}</div>
                  <input
                    placeholder="Batch No"
                    value={b.batchNo}
                    onChange={(e) => {
                      const next = [...batches];
                      next[idx].batchNo = e.target.value.toUpperCase();
                      setBatches(next);
                    }}
                    className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5"
                  />
                  <input
                    placeholder="Expiry YYYY-MM"
                    value={b.expiryDate}
                    onChange={(e) => {
                      const next = [...batches];
                      next[idx].expiryDate = e.target.value;
                      setBatches(next);
                    }}
                    className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5"
                  />
                </div>
              ))}
            </div>

            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <label className="space-y-1 font-semibold text-gray-800">
                Verifying Registered Pharmacist
                <input
                  value={verifiedBy}
                  onChange={(e) => setVerifiedBy(e.target.value)}
                  placeholder="Pharmacist full name"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                />
              </label>
              <label className="space-y-1 font-semibold text-gray-800">
                Pharmacist Note (Visible to customer)
                <input
                  value={rxNote}
                  onChange={(e) => setRxNote(e.target.value)}
                  placeholder="Verified OK / Reason if rejected"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                />
              </label>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => submitRxDecision("Rejected")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-xs font-semibold text-red-800 hover:bg-red-100"
              >
                <XCircle className="h-4 w-4" /> Reject Prescription
              </button>
              <button
                type="button"
                onClick={() => submitRxDecision("Verified")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-5 py-2 text-xs font-semibold text-white hover:bg-forest-light"
              >
                <CheckCircle2 className="h-4 w-4" /> Verify Rx &amp; Approve
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
