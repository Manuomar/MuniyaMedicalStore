"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, FileUp, Clock, PhoneCall, CheckCircle2 } from "lucide-react";
import AdminShell from "../../components/admin/AdminShell";
import Pagination from "../../components/admin/Pagination";
import { INQUIRY_STATUSES } from "../../../lib/constants";
import { formatDateIN } from "../../../lib/validate";

export default function AdminInquiriesPage() {
  const [rows, setRows] = useState([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/inquiries");
    if (r.status === 401) return (location.href = "/admin/login");
    const data = await r.json();
    if (Array.isArray(data)) setRows(data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function update(iq, status) {
    await fetch("/api/admin/inquiries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: iq._id, status, adminNote: iq.adminNote }),
    });
    load();
  }

  const stats = useMemo(() => ({
    total: rows.length,
    newCount: rows.filter((r) => r.status === "New").length,
    contacted: rows.filter((r) => r.status === "Contacted").length,
    done: rows.filter((r) => r.status === "Completed" || r.status === "Closed").length,
  }), [rows]);

  const filtered = useMemo(() => {
    if (statusFilter === "All") return rows;
    if (statusFilter === "Done") return rows.filter((r) => r.status === "Completed" || r.status === "Closed");
    return rows.filter((r) => r.status === statusFilter);
  }, [rows, statusFilter]);

  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <AdminShell title="Rx Inquiries" subtitle="Quick prescription uploads submitted for pharmacist callback.">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button type="button" onClick={() => { setStatusFilter("All"); setPage(1); }} className={`rounded-xl border p-3.5 text-left transition ${statusFilter === "All" ? "border-forest bg-gold-soft" : "border-gray-200 bg-white hover:border-forest"}`}>
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500"><FileUp className="h-3.5 w-3.5 text-forest" /> Total Inquiries</div>
          <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{stats.total}</div>
        </button>
        <button type="button" onClick={() => { setStatusFilter(statusFilter === "New" ? "All" : "New"); setPage(1); }} className={`rounded-xl border p-3.5 text-left transition ${statusFilter === "New" ? "border-amber-500 bg-amber-50" : "border-amber-200 bg-amber-50/40 hover:border-amber-400"}`}>
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-800"><Clock className="h-3.5 w-3.5" /> New (Callback)</div>
          <div className="mt-1 text-xl font-bold text-amber-950 tabular-nums">{stats.newCount}</div>
        </button>
        <button type="button" onClick={() => { setStatusFilter(statusFilter === "Contacted" ? "All" : "Contacted"); setPage(1); }} className={`rounded-xl border p-3.5 text-left transition ${statusFilter === "Contacted" ? "border-sky-500 bg-sky-50" : "border-sky-200 bg-sky-50/40 hover:border-sky-400"}`}>
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-sky-800"><PhoneCall className="h-3.5 w-3.5" /> Contacted</div>
          <div className="mt-1 text-xl font-bold text-sky-950 tabular-nums">{stats.contacted}</div>
        </button>
        <button type="button" onClick={() => { setStatusFilter(statusFilter === "Done" ? "All" : "Done"); setPage(1); }} className={`rounded-xl border p-3.5 text-left transition ${statusFilter === "Done" ? "border-emerald-500 bg-emerald-50" : "border-emerald-200 bg-emerald-50/40 hover:border-emerald-400"}`}>
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-800"><CheckCircle2 className="h-3.5 w-3.5" /> Completed / Closed</div>
          <div className="mt-1 text-xl font-bold text-emerald-950 tabular-nums">{stats.done}</div>
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-left text-xs">
            <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
              <tr>
                <th className="px-4 py-3">Ref</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">File</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {!pageRows.length ? (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-gray-500">No prescription inquiries yet.</td></tr>
              ) : (
                pageRows.map((iq) => (
                  <tr key={iq._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-mono font-bold text-gray-900">{iq.ticketNo}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-500">{formatDateIN(iq.createdAt, true)}</td>
                    <td className="px-4 py-3"><div className="font-semibold text-gray-900">{iq.name}</div><div className="text-[11px] text-gray-500">{iq.phone} · {iq.email}</div></td>
                    <td className="px-4 py-3 text-gray-600">{iq.notes || "—"}</td>
                    <td className="px-4 py-3">
                      <select value={iq.status} onChange={(e) => update(iq, e.target.value)} className="rounded-md border border-gray-200 bg-white px-2 py-1 font-semibold">
                        {INQUIRY_STATUSES.map((s) => <option key={s}>{s}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {iq.rxFile?.id ? (
                        <a href={`/api/admin/rx?inqId=${iq._id}`} className="inline-flex items-center gap-1 rounded-md bg-forest px-2.5 py-1.5 font-semibold text-white">
                          <Download className="h-3.5 w-3.5" /> Rx
                        </a>
                      ) : "—"}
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
