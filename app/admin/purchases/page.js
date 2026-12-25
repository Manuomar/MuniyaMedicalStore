"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search, Pencil, Download, FileSpreadsheet, CheckCircle2, Clock, IndianRupee } from "lucide-react";
import AdminShell from "../../components/admin/AdminShell";
import AdminSearchBar from "../../components/admin/AdminSearchBar";
import Pagination from "../../components/admin/Pagination";
import { formatINR } from "../../../lib/validate";

const PAY_BADGE = {
  Paid: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Partial: "bg-amber-50 text-amber-800 border-amber-200",
  Pending: "bg-red-50 text-red-800 border-red-200",
};

export default function AdminPurchasesPage() {
  const [bills, setBills] = useState([]);
  const [q, setQ] = useState("");
  const [payFilter, setPayFilter] = useState("All");
  const [range, setRange] = useState("all"); // "today" | "week" | "month" | "custom" | "all"
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [msg, setMsg] = useState({ type: "", text: "" });

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/purchases");
    if (r.status === 401) return (location.href = "/admin/login");
    const data = await r.json();
    if (Array.isArray(data)) setBills(data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const dateFiltered = useMemo(() => {
    const pad = (n) => String(n).padStart(2, "0");
    const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const now = new Date();
    const todayStr = toISO(now);
    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    const weekStr = toISO(weekStart);
    const monthStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;

    return bills.filter((b) => {
      const d = String(b.billDate || "");
      if (range === "today" && d !== todayStr) return false;
      if (range === "week" && d < weekStr) return false;
      if (range === "month" && d < monthStr) return false;
      if (range === "custom") {
        if (fromDate && d < fromDate) return false;
        if (toDate && d > toDate) return false;
      }
      return true;
    });
  }, [bills, range, fromDate, toDate]);

  const stats = useMemo(() => {
    const total = dateFiltered.reduce((s, b) => s + Number(b.total || 0), 0);
    const itc = dateFiltered.reduce((s, b) => s + Number(b.gstAmount || 0), 0);
    const paid = dateFiltered.reduce((s, b) => s + Number(b.paidAmount || 0), 0);
    const pending = Math.max(0, total - paid);
    const pendingCount = dateFiltered.filter((b) => b.paymentStatus !== "Paid").length;
    const paidCount = dateFiltered.filter((b) => b.paymentStatus === "Paid").length;
    const units = dateFiltered.reduce(
      (s, b) => s + (b.items || []).reduce((u, i) => u + Number(i.qty || 0) + Number(i.freeQty || 0), 0),
      0
    );
    return { count: dateFiltered.length, total, itc, paid, pending, pendingCount, paidCount, units };
  }, [dateFiltered]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return dateFiltered.filter((b) => {
      if (payFilter !== "All" && b.paymentStatus !== payFilter) return false;
      if (!s) return true;
      const itemNames = (b.items || []).map((i) => `${i.name} ${i.batchNo}`).join(" ");
      return `${b.billNo} ${b.agentName || ""} ${itemNames}`.toLowerCase().includes(s);
    });
  }, [dateFiltered, q, payFilter]);

  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  /* Hard delete commented out — purchase bills are kept in history for GST / ITC audit
  async function remove(b) {
    if (!confirm(`Delete bill "${b.billNo}"? This will reverse its added stock quantities.`)) return;
    setMsg({ type: "", text: "" });
    const r = await fetch("/api/admin/purchases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ _id: b._id, remove: true }),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      setMsg({ type: "success", text: `Deleted bill "${b.billNo}" and reversed stock.` });
      load();
    } else {
      setMsg({ type: "error", text: j.error || "Could not delete purchase bill." });
    }
  }
  */

  return (
    <AdminShell
      title="Purchase Bills (Stock-In)"
      subtitle="Record supplier GST bills with bill numbers. Adding, modifying, or deleting automatically syncs inventory stock."
      actions={
        <>
          <a
            href="/api/admin/export-purchases"
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-50"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </a>
          <Link
            href="/admin/purchases/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-4 py-2 text-xs font-semibold text-white hover:bg-forest-light"
          >
            <Plus className="h-4 w-4" /> Add Purchase Bill
          </Link>
        </>
      }
    >
      {msg.text && (
        <div role="status" className={`rounded-lg border px-4 py-2.5 text-xs font-medium ${msg.type === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}>
          {msg.text}
        </div>
      )}

      {/* Purchase Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => { setPayFilter("All"); setPage(1); }}
          className={`rounded-xl border p-3.5 text-left transition ${payFilter === "All" ? "border-forest bg-gold-soft" : "border-gray-200 bg-white hover:border-forest"}`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500">
            <FileSpreadsheet className="h-3.5 w-3.5 text-forest" /> Total Bills
          </div>
          <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{stats.count}</div>
          <div className="text-[10px] text-gray-500 tabular-nums">{stats.units} units received (incl. Free)</div>
        </button>

        <div className="rounded-xl border border-gray-200 bg-white p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500">
            <IndianRupee className="h-3.5 w-3.5 text-forest" /> Total Purchases
          </div>
          <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{formatINR(stats.total)}</div>
          <div className="text-[10px] text-emerald-700 tabular-nums">ITC GST: {formatINR(stats.itc)}</div>
        </div>

        <button
          type="button"
          onClick={() => { setPayFilter(payFilter === "Paid" ? "All" : "Paid"); setPage(1); }}
          className={`rounded-xl border p-3.5 text-left transition ${payFilter === "Paid" ? "border-emerald-500 bg-emerald-50" : "border-emerald-200 bg-emerald-50/40 hover:border-emerald-400"}`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5" /> Total Paid
          </div>
          <div className="mt-1 text-xl font-bold text-emerald-950 tabular-nums">{formatINR(stats.paid)}</div>
          <div className="text-[10px] text-emerald-700">{stats.paidCount} paid bill{stats.paidCount !== 1 ? "s" : ""}</div>
        </button>

        <button
          type="button"
          onClick={() => { setPayFilter(payFilter === "Pending" ? "All" : "Pending"); setPage(1); }}
          className={`rounded-xl border p-3.5 text-left transition ${payFilter === "Pending" ? "border-amber-500 bg-amber-50" : "border-amber-200 bg-amber-50/40 hover:border-amber-400"}`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-800">
            <Clock className="h-3.5 w-3.5" /> Pending Payable
          </div>
          <div className="mt-1 text-xl font-bold text-amber-950 tabular-nums">{formatINR(stats.pending)}</div>
          <div className="text-[10px] text-amber-700">{stats.pendingCount} unpaid / partial</div>
        </button>
      </div>

      <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <AdminSearchBar
            value={q}
            onSearch={(val) => {
              setQ(val);
              setPage(1);
            }}
            placeholder="Search bill no, agent, medicine, batch..."
            className="min-w-[260px] max-w-md flex-1"
          />
          <select
            value={payFilter}
            onChange={(e) => {
              setPayFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-800"
          >
            <option value="All">All Payments</option>
            <option value="Paid">Paid</option>
            <option value="Partial">Partial</option>
            <option value="Pending">Pending</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-2.5">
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

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-left text-xs">
            <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
              <tr>
                <th className="px-4 py-3">Bill No.</th>
                <th className="px-4 py-3">Bill Date</th>
                <th className="px-4 py-3">Supplier / Agent</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {!pageRows.length ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-gray-500">
                    No purchase bills recorded yet. Click &ldquo;Add Purchase Bill&rdquo; to enter supplier stock invoices.
                  </td>
                </tr>
              ) : (
                pageRows.map((b) => (
                  <tr key={b._id} className="hover:bg-gray-50">
                    <td className="whitespace-nowrap px-4 py-3 font-mono font-bold text-gray-900">
                      {b.billNo}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                      {b.billDate}
                    </td>
                    <td className="px-4 py-3 text-gray-800">
                      {b.agentId ? (
                        <Link href={`/admin/agents/${b.agentId}`} className="font-medium text-forest hover:underline">
                          {b.agentName || "View Supplier"}
                        </Link>
                      ) : (
                        b.agentName || "Direct Purchase"
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {(b.items || []).reduce((s, i) => s + Number(i.qty || 0), 0)} unit(s) ({(b.items || []).length} line)
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${PAY_BADGE[b.paymentStatus] || "bg-gray-100 text-gray-700"}`}>
                        {b.paymentStatus}
                      </span>
                      <div className="mt-0.5 text-[10px] text-gray-500">{b.paymentMethod}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-gray-900 tabular-nums">
                      <div>{formatINR(b.total)}</div>
                      {b.paymentStatus === "Partial" && (
                        <div className="text-[10px] font-normal text-gray-500">Paid: {formatINR(b.paidAmount)}</div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <Link
                        href={`/admin/purchases/${b._id}`}
                        className="inline-flex items-center gap-1 rounded-md border border-gray-200 px-2.5 py-1.5 font-semibold text-gray-800 hover:bg-gray-100"
                      >
                        <Pencil className="h-3.5 w-3.5" /> Modify
                      </Link>
                      {/* Hard delete commented out — preserve purchase history for GST/ITC audit
                      <button type="button" onClick={() => remove(b)} title="Delete bill & reverse stock">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      */}
                    </td>
                  </tr>
                ))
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
