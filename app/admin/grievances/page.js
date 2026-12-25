"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MessageSquareWarning, AlertTriangle, Clock, CheckCircle2 } from "lucide-react";
import AdminShell from "../../components/admin/AdminShell";
import Pagination from "../../components/admin/Pagination";
import { GRIEVANCE_STATUSES } from "../../../lib/constants";
import { formatDateIN } from "../../../lib/validate";

export default function AdminGrievancesPage() {
  const [rows, setRows] = useState([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/grievances");
    if (r.status === 401) return (location.href = "/admin/login");
    const data = await r.json();
    if (Array.isArray(data)) setRows(data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function update(g, status, adminNote) {
    await fetch("/api/admin/grievances", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: g._id, status, adminNote }),
    });
    load();
  }

  const stats = useMemo(() => ({
    total: rows.length,
    open: rows.filter((r) => r.status === "Open").length,
    ack: rows.filter((r) => r.status === "Acknowledged").length,
    resolved: rows.filter((r) => r.status === "Resolved").length,
  }), [rows]);

  const filtered = useMemo(
    () => (statusFilter === "All" ? rows : rows.filter((r) => r.status === statusFilter)),
    [rows, statusFilter]
  );

  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <AdminShell title="Grievances & Messages" subtitle="E-Commerce Rules 2020: Acknowledge within 48h, resolve within 30 days.">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button type="button" onClick={() => { setStatusFilter("All"); setPage(1); }} className={`rounded-xl border p-3.5 text-left transition ${statusFilter === "All" ? "border-forest bg-gold-soft" : "border-gray-200 bg-white hover:border-forest"}`}>
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500"><MessageSquareWarning className="h-3.5 w-3.5 text-forest" /> Total Tickets</div>
          <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{stats.total}</div>
        </button>
        <button type="button" onClick={() => { setStatusFilter(statusFilter === "Open" ? "All" : "Open"); setPage(1); }} className={`rounded-xl border p-3.5 text-left transition ${statusFilter === "Open" ? "border-red-500 bg-red-50" : "border-red-200 bg-red-50/40 hover:border-red-400"}`}>
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-red-800"><AlertTriangle className="h-3.5 w-3.5" /> Open (48h SLA)</div>
          <div className="mt-1 text-xl font-bold text-red-950 tabular-nums">{stats.open}</div>
        </button>
        <button type="button" onClick={() => { setStatusFilter(statusFilter === "Acknowledged" ? "All" : "Acknowledged"); setPage(1); }} className={`rounded-xl border p-3.5 text-left transition ${statusFilter === "Acknowledged" ? "border-amber-500 bg-amber-50" : "border-amber-200 bg-amber-50/40 hover:border-amber-400"}`}>
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-800"><Clock className="h-3.5 w-3.5" /> Acknowledged</div>
          <div className="mt-1 text-xl font-bold text-amber-950 tabular-nums">{stats.ack}</div>
        </button>
        <button type="button" onClick={() => { setStatusFilter(statusFilter === "Resolved" ? "All" : "Resolved"); setPage(1); }} className={`rounded-xl border p-3.5 text-left transition ${statusFilter === "Resolved" ? "border-emerald-500 bg-emerald-50" : "border-emerald-200 bg-emerald-50/40 hover:border-emerald-400"}`}>
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-800"><CheckCircle2 className="h-3.5 w-3.5" /> Resolved</div>
          <div className="mt-1 text-xl font-bold text-emerald-950 tabular-nums">{stats.resolved}</div>
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-left text-xs">
            <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
              <tr>
                <th className="px-4 py-3">Ticket</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Category / Message</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Resolution Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {!pageRows.length ? (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-gray-500">No grievances submitted yet.</td></tr>
              ) : (
                pageRows.map((g) => (
                  <tr key={g._id} className="align-top hover:bg-gray-50">
                    <td className="whitespace-nowrap px-4 py-3 font-mono font-bold text-gray-900">{g.ticketNo}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-500">{formatDateIN(g.createdAt)}</td>
                    <td className="px-4 py-3"><div className="font-semibold text-gray-900">{g.name}</div><div className="text-[11px] text-gray-500">{g.email}</div></td>
                    <td className="max-w-xs px-4 py-3"><div className="font-semibold text-forest">{g.category}</div><p className="mt-0.5 text-gray-700">{g.message}</p></td>
                    <td className="px-4 py-3">
                      <select value={g.status} onChange={(e) => update(g, e.target.value, g.adminNote)} className="rounded-md border border-gray-200 bg-white px-2 py-1 font-semibold">
                        {GRIEVANCE_STATUSES.map((s) => <option key={s}>{s}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5">
                        <input id={`gn-${g._id}`} defaultValue={g.adminNote || ""} placeholder="Note..." className="w-40 rounded-md border border-gray-200 px-2 py-1" />
                        <button type="button" onClick={() => update(g, g.status, document.getElementById(`gn-${g._id}`)?.value || "")} className="rounded-md bg-forest px-2.5 py-1 font-semibold text-white">Save</button>
                      </div>
                    </td>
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
