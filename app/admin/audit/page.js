"use client";
import { useEffect, useMemo, useState } from "react";
import { ScrollText, Package, ShoppingBag, ShieldCheck } from "lucide-react";
import AdminShell from "../../components/admin/AdminShell";
import Pagination from "../../components/admin/Pagination";
import { formatDateIN } from "../../../lib/validate";

export default function AdminAuditPage() {
  const [logs, setLogs] = useState([]);
  const [groupFilter, setGroupFilter] = useState("All"); // "All" | "stock" | "sales" | "security"
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => {
    fetch("/api/admin/audit")
      .then((r) => (r.status === 401 ? (location.href = "/admin/login") : r.json()))
      .then((d) => Array.isArray(d) && setLogs(d));
  }, []);

  const stats = useMemo(() => ({
    total: logs.length,
    stock: logs.filter((a) => /^(PRODUCT_|PURCHASE_|STOCK_)/.test(a.action || "")).length,
    sales: logs.filter((a) => /^(COUNTER_SALE|ORDER_)/.test(a.action || "")).length,
    security: logs.filter((a) => /^(RX_|EXPORT_|LOGIN|SETTINGS_)/.test(a.action || "")).length,
  }), [logs]);

  const filtered = useMemo(() => {
    if (groupFilter === "stock") return logs.filter((a) => /^(PRODUCT_|PURCHASE_|STOCK_)/.test(a.action || ""));
    if (groupFilter === "sales") return logs.filter((a) => /^(COUNTER_SALE|ORDER_)/.test(a.action || ""));
    if (groupFilter === "security") return logs.filter((a) => /^(RX_|EXPORT_|LOGIN|SETTINGS_)/.test(a.action || ""));
    return logs;
  }, [logs, groupFilter]);

  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <AdminShell title="Audit Log" subtitle="Immutable trail of logins, stock changes, prescription approvals, and exports.">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button type="button" onClick={() => { setGroupFilter("All"); setPage(1); }} className={`rounded-xl border p-3.5 text-left transition ${groupFilter === "All" ? "border-forest bg-gold-soft" : "border-gray-200 bg-white hover:border-forest"}`}>
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500"><ScrollText className="h-3.5 w-3.5 text-forest" /> Total Events</div>
          <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{stats.total}</div>
        </button>
        <button type="button" onClick={() => { setGroupFilter(groupFilter === "stock" ? "All" : "stock"); setPage(1); }} className={`rounded-xl border p-3.5 text-left transition ${groupFilter === "stock" ? "border-emerald-500 bg-emerald-50" : "border-emerald-200 bg-emerald-50/40 hover:border-emerald-400"}`}>
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-800"><Package className="h-3.5 w-3.5" /> Stock &amp; Purchases</div>
          <div className="mt-1 text-xl font-bold text-emerald-950 tabular-nums">{stats.stock}</div>
        </button>
        <button type="button" onClick={() => { setGroupFilter(groupFilter === "sales" ? "All" : "sales"); setPage(1); }} className={`rounded-xl border p-3.5 text-left transition ${groupFilter === "sales" ? "border-sky-500 bg-sky-50" : "border-sky-200 bg-sky-50/40 hover:border-sky-400"}`}>
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-sky-800"><ShoppingBag className="h-3.5 w-3.5" /> Sales &amp; Orders</div>
          <div className="mt-1 text-xl font-bold text-sky-950 tabular-nums">{stats.sales}</div>
        </button>
        <button type="button" onClick={() => { setGroupFilter(groupFilter === "security" ? "All" : "security"); setPage(1); }} className={`rounded-xl border p-3.5 text-left transition ${groupFilter === "security" ? "border-indigo-500 bg-indigo-50" : "border-indigo-200 bg-indigo-50/40 hover:border-indigo-400"}`}>
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-indigo-800"><ShieldCheck className="h-3.5 w-3.5" /> Rx / Exports / Auth</div>
          <div className="mt-1 text-xl font-bold text-indigo-950 tabular-nums">{stats.security}</div>
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-left text-xs">
            <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Details</th>
                <th className="px-4 py-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {!pageRows.length ? (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-gray-500">No audit events recorded yet.</td></tr>
              ) : (
                pageRows.map((a) => (
                  <tr key={a._id} className="hover:bg-gray-50">
                    <td className="whitespace-nowrap px-4 py-2.5 text-gray-500">{formatDateIN(a.createdAt, true)}</td>
                    <td className="px-4 py-2.5 font-medium text-gray-900">{a.actor}</td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-forest">{a.action}</td>
                    <td className="px-4 py-2.5 text-gray-800">{a.target}</td>
                    <td className="px-4 py-2.5 text-gray-600">{a.details}</td>
                    <td className="px-4 py-2.5 font-mono text-gray-500">{a.ip}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination total={filtered.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(n) => { setPageSize(n); setPage(1); }} />
      </div>
    </AdminShell>
  );
}
