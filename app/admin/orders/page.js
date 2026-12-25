"use client";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Download,
  Search,
  FileText,
  Receipt,
  ArrowRight,
  ReceiptIndianRupee,
  Banknote,
  Smartphone,
  CreditCard,
  Clock,
  Globe,
  Store,
  Ban,
} from "lucide-react";
import AdminShell from "../../components/admin/AdminShell";
import AdminSearchBar from "../../components/admin/AdminSearchBar";
import Pagination from "../../components/admin/Pagination";
import { ORDER_STATUSES, PAYMENT_METHODS } from "../../../lib/constants";
import { formatDateIN, formatINR } from "../../../lib/validate";

const STATUS_BADGE = {
  Pending: "bg-amber-50 text-amber-800 border-amber-200",
  "Awaiting Rx": "bg-orange-50 text-orange-800 border-orange-200",
  Processing: "bg-blue-50 text-blue-800 border-blue-200",
  "Out for Delivery": "bg-indigo-50 text-indigo-800 border-indigo-200",
  Delivered: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Cancelled: "bg-gray-100 text-gray-600 border-gray-200",
};

const PAY_BADGE = {
  Cash: "bg-emerald-50 text-emerald-800 border-emerald-200",
  UPI: "bg-indigo-50 text-indigo-800 border-indigo-200",
  Card: "bg-sky-50 text-sky-800 border-sky-200",
  COD: "bg-amber-50 text-amber-800 border-amber-200",
};

const STATUS_PRIORITY = {
  "Awaiting Rx": 0,
  Pending: 1,
  Processing: 2,
  "Out for Delivery": 3,
  Delivered: 4,
  Cancelled: 5,
};

function OrdersContent() {
  const sp = useSearchParams();
  const router = useRouter();
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [sourceFilter, setSourceFilter] = useState(sp.get("source") || "All");
  const [payFilter, setPayFilter] = useState(sp.get("payment") || "All");
  const [payStatusFilter, setPayStatusFilter] = useState("All");
  const [sortMode, setSortMode] = useState("pending"); // "pending" | "newest"
  const [range, setRange] = useState("all"); // "today" | "week" | "month" | "custom" | "all"
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/orders");
    if (r.status === 401) return (location.href = "/admin/login");
    const data = await r.json();
    if (Array.isArray(data)) setOrders(data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startWeek = new Date(startToday);
    startWeek.setDate(startWeek.getDate() - 6);
    const startMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const fromDt = fromDate ? new Date(`${fromDate}T00:00:00+05:30`) : null;
    const toDt = toDate ? new Date(`${toDate}T23:59:59.999+05:30`) : null;

    const list = orders.filter((o) => {
      const dt = new Date(o.createdAt);
      if (range === "today" && dt < startToday) return false;
      if (range === "week" && dt < startWeek) return false;
      if (range === "month" && dt < startMonth) return false;
      if (range === "custom") {
        if (fromDt && dt < fromDt) return false;
        if (toDt && dt > toDt) return false;
      }
      if (statusFilter !== "All" && o.status !== statusFilter) return false;
      if (sourceFilter !== "All" && (o.source || "ONLINE") !== sourceFilter) return false;
      const pm = o.paymentMethod || "COD";
      if (payFilter !== "All" && pm !== payFilter) return false;
      const ps = o.paymentStatus || (o.source === "POS" ? "Paid" : "Pending");
      if (payStatusFilter !== "All" && ps !== payStatusFilter) return false;
      if (!s) return true;
      return `${o.invoiceNo || ""} ${o.name || ""} ${o.phone || ""} ${o.email || ""} ${o.paymentRef || ""}`
        .toLowerCase()
        .includes(s);
    });

    if (sortMode === "pending") {
      return [...list].sort((a, b) => {
        const pa = STATUS_PRIORITY[a.status] ?? 9;
        const pb = STATUS_PRIORITY[b.status] ?? 9;
        if (pa !== pb) return pa - pb;
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
    }
    return [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [orders, range, fromDate, toDate, statusFilter, sourceFilter, payFilter, payStatusFilter, sortMode, q]);

  // Reconciliation summary across filtered NON-cancelled orders
  const summary = useMemo(() => {
    const active = filtered.filter((o) => o.status !== "Cancelled");
    const calc = (list) => ({
      total: list.reduce((s, o) => s + Number(o.total || 0), 0),
      count: list.length,
    });
    const method = (o) => o.paymentMethod || "COD";
    const status = (o) => o.paymentStatus || (o.source === "POS" ? "Paid" : "Pending");
    return {
      all: calc(active),
      online: calc(active.filter((o) => (o.source || "ONLINE") !== "POS")),
      pos: calc(active.filter((o) => o.source === "POS")),
      cash: calc(active.filter((o) => method(o) === "Cash")),
      upi: calc(active.filter((o) => method(o) === "UPI")),
      card: calc(active.filter((o) => method(o) === "Card")),
      pending: calc(active.filter((o) => status(o) !== "Paid")),
    };
  }, [filtered]);

  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <AdminShell
      title="Orders & Sales"
      subtitle="Track Online deliveries and Counter (POS) sales with Cash, UPI, Card, and Pending COD reconciliation."
      actions={
        <>
          <a
            href="/api/admin/export-orders"
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-50"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </a>
          <Link
            href="/admin/counter-sale"
            className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-3.5 py-2 text-xs font-semibold text-white hover:bg-forest-light"
          >
            <ReceiptIndianRupee className="h-3.5 w-3.5" /> New Counter Sale
          </Link>
        </>
      }
    >
      {/* Channel & Payment Reconciliation Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-gray-200 bg-white p-3">
          <div className="flex items-center gap-1 text-[11px] font-medium text-gray-500">
            <Globe className="h-3.5 w-3.5 text-sky-700" /> Online
          </div>
          <div className="mt-1 text-base font-bold text-gray-900 tabular-nums">{formatINR(summary.online.total)}</div>
          <div className="text-[10px] text-gray-500">{summary.online.count} order{summary.online.count !== 1 ? "s" : ""}</div>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-3">
          <div className="flex items-center gap-1 text-[11px] font-medium text-gray-500">
            <Store className="h-3.5 w-3.5 text-purple-700" /> Counter (POS)
          </div>
          <div className="mt-1 text-base font-bold text-gray-900 tabular-nums">{formatINR(summary.pos.total)}</div>
          <div className="text-[10px] text-gray-500">{summary.pos.count} bill{summary.pos.count !== 1 ? "s" : ""}</div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
          <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-800">
            <Banknote className="h-3.5 w-3.5" /> Cash
          </div>
          <div className="mt-1 text-base font-bold text-emerald-950 tabular-nums">{formatINR(summary.cash.total)}</div>
          <div className="text-[10px] text-emerald-700">{summary.cash.count} bill{summary.cash.count !== 1 ? "s" : ""}</div>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3">
          <div className="flex items-center gap-1 text-[11px] font-medium text-indigo-800">
            <Smartphone className="h-3.5 w-3.5" /> UPI
          </div>
          <div className="mt-1 text-base font-bold text-indigo-950 tabular-nums">{formatINR(summary.upi.total)}</div>
          <div className="text-[10px] text-indigo-700">{summary.upi.count} bill{summary.upi.count !== 1 ? "s" : ""}</div>
        </div>
        <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-3">
          <div className="flex items-center gap-1 text-[11px] font-medium text-sky-800">
            <CreditCard className="h-3.5 w-3.5" /> Card
          </div>
          <div className="mt-1 text-base font-bold text-sky-950 tabular-nums">{formatINR(summary.card.total)}</div>
          <div className="text-[10px] text-sky-700">{summary.card.count} bill{summary.card.count !== 1 ? "s" : ""}</div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3">
          <div className="flex items-center gap-1 text-[11px] font-medium text-amber-800">
            <Clock className="h-3.5 w-3.5" /> Unpaid / COD
          </div>
          <div className="mt-1 text-base font-bold text-amber-950 tabular-nums">{formatINR(summary.pending.total)}</div>
          <div className="text-[10px] text-amber-700">{summary.pending.count} pending</div>
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-3.5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <AdminSearchBar
            value={q}
            onSearch={(val) => {
              setQ(val);
              setPage(1);
            }}
            placeholder="Search invoice, customer, phone, UTR ref..."
            className="flex-1 md:max-w-md"
          />
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-gray-100 p-1 text-[11px] font-semibold">
              {[
                { id: "today", label: "Today" },
                { id: "week", label: "7 Days" },
                { id: "month", label: "This Month" },
                { id: "all", label: "All Time" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setRange(t.id);
                    setFromDate("");
                    setToDate("");
                    setPage(1);
                  }}
                  className={`rounded-md px-2.5 py-1 transition ${
                    range === t.id ? "bg-forest text-white" : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <input
                type="date"
                aria-label="From date"
                value={fromDate}
                onChange={(e) => {
                  const v = e.target.value;
                  setFromDate(v);
                  if (!toDate && v) setToDate(v);
                  setRange(v || toDate ? "custom" : "all");
                  setPage(1);
                }}
                className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs"
              />
              <span className="text-gray-400">to</span>
              <input
                type="date"
                aria-label="To date"
                value={toDate}
                onChange={(e) => {
                  const v = e.target.value;
                  setToDate(v);
                  setRange(fromDate || v ? "custom" : "all");
                  setPage(1);
                }}
                className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs"
              />
              {range === "custom" && (
                <button
                  type="button"
                  onClick={() => {
                    setFromDate("");
                    setToDate("");
                    setRange("all");
                    setPage(1);
                  }}
                  className="rounded-md px-2 py-1 font-semibold text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800"
          >
            <option value="All">All Channels</option>
            <option value="ONLINE">Online Orders</option>
            <option value="POS">Counter Sales (POS)</option>
          </select>
          <select
            value={payFilter}
            onChange={(e) => {
              setPayFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800"
          >
            <option value="All">All Payments</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <select
            value={payStatusFilter}
            onChange={(e) => {
              setPayStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800"
          >
            <option value="All">Paid &amp; Pending</option>
            <option value="Paid">Paid</option>
            <option value="Pending">Pending</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800"
          >
            <option value="All">All Order Statuses</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={sortMode}
            onChange={(e) => {
              setSortMode(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800"
          >
            <option value="pending">Sort: Pending First</option>
            <option value="newest">Sort: Newest First</option>
          </select>
          <div className="ml-auto text-xs font-semibold text-gray-600 tabular-nums">
            Active Total: <span className="text-gray-900">{formatINR(summary.all.total)}</span> ({summary.all.count} bills)
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-left text-xs">
            <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
              <tr>
                <th className="px-4 py-3">Invoice</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {!pageRows.length ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-gray-500">
                    No orders match your filter.
                  </td>
                </tr>
              ) : (
                pageRows.map((o) => {
                  const pm = o.paymentMethod || "COD";
                  const ps = o.paymentStatus || (o.source === "POS" ? "Paid" : "Pending");
                  return (
                    <tr
                      key={o._id}
                      onClick={(e) => {
                        if (e.target.closest("a,button,input,select")) return;
                        router.push(`/admin/orders/${o._id}`);
                      }}
                      className="cursor-pointer hover:bg-gray-50"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono font-bold text-gray-900">
                        <Link href={`/admin/orders/${o._id}`} className="text-forest hover:underline">
                          {o.invoiceNo || o._id.slice(-8)}
                        </Link>
                        <div className="font-sans text-[10px] font-normal text-gray-500">
                          {(o.items || []).reduce((s, i) => s + Number(i.qty || 0), 0)} unit(s)
                          {o.rxRequired && (
                            <span
                              className={`ml-1.5 font-semibold ${
                                o.rxStatus === "Verified"
                                  ? "text-emerald-700"
                                  : o.rxStatus === "Rejected"
                                    ? "text-red-700"
                                    : "text-amber-700"
                              }`}
                            >
                              · Rx: {o.rxStatus}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                            o.source === "POS"
                              ? "bg-purple-50 text-purple-800"
                              : "bg-sky-50 text-sky-800"
                          }`}
                        >
                          {o.source === "POS" ? "Counter" : "Online"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-500">
                        {formatDateIN(o.createdAt, true)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-gray-900">{o.name}</div>
                        <div className="text-[11px] text-gray-500">{o.phone || o.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1">
                          <span
                            className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                              PAY_BADGE[pm] || "bg-gray-100 text-gray-700 border-gray-200"
                            }`}
                          >
                            {pm}
                          </span>
                          <span
                            className={`text-[10px] font-semibold ${
                              ps === "Paid" ? "text-emerald-700" : "text-amber-700"
                            }`}
                          >
                            {ps}
                          </span>
                        </div>
                        {o.paymentRef && (
                          <div className="mt-0.5 max-w-[130px] truncate font-mono text-[10px] text-gray-400">
                            {o.paymentRef}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            STATUS_BADGE[o.status] || "bg-gray-100 text-gray-700"
                          }`}
                        >
                          {o.status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-gray-900 tabular-nums">
                        <div>{formatINR(o.total)}</div>
                        {Number(o.discount || 0) > 0 && (
                          <div className="text-[10px] font-normal text-emerald-700">
                            -{formatINR(o.discount)} disc
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <Link
                          href={`/receipt/${o._id}?format=thermal`}
                          target="_blank"
                          title="Print 80mm Thermal Slip"
                          className="mr-1 inline-flex items-center rounded-md border border-gray-200 p-1.5 text-gray-700 hover:bg-gray-100"
                        >
                          <Receipt className="h-3.5 w-3.5" />
                        </Link>
                        <Link
                          href={`/receipt/${o._id}?format=a4`}
                          target="_blank"
                          title="Print A4 Tax Invoice"
                          className="mr-1.5 inline-flex items-center rounded-md border border-gray-200 p-1.5 text-gray-700 hover:bg-gray-100"
                        >
                          <FileText className="h-3.5 w-3.5" />
                        </Link>
                        <Link
                          href={`/admin/orders/${o._id}`}
                          className="mr-1.5 inline-flex items-center gap-1 rounded-md bg-forest px-2.5 py-1.5 font-semibold text-white hover:bg-forest-light"
                        >
                          Manage <ArrowRight className="h-3 w-3" />
                        </Link>
                        {o.status !== "Cancelled" && (
                          <button
                            type="button"
                            title="Disable / Cancel Order (Restores stock)"
                            onClick={async () => {
                              const reason = window.prompt(
                                `Disable / Cancel order ${o.invoiceNo || o._id.slice(-8)}?\nStock will be restored automatically.\n\nOptional reason:`,
                                "Cancelled by admin"
                              );
                              if (reason === null) return;
                              const r = await fetch("/api/admin/orders", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  id: o._id,
                                  status: "Cancelled",
                                  note: reason.trim() || "Disabled / cancelled by admin",
                                }),
                              });
                              if (r.ok) await load();
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 font-semibold text-amber-800 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                          >
                            <Ban className="h-3.5 w-3.5" /> Disable
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          total={filtered.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(n) => {
            setPageSize(n);
            setPage(1);
          }}
        />
      </div>
    </AdminShell>
  );
}

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-gray-500">Loading orders...</div>}>
      <OrdersContent />
    </Suspense>
  );
}
