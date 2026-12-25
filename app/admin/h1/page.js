"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Printer, BookOpenCheck, Package, Users, Pill } from "lucide-react";
import AdminShell from "../../components/admin/AdminShell";
import Pagination from "../../components/admin/Pagination";
import { formatDateIN } from "../../../lib/validate";

export default function AdminH1Page() {
  const [entries, setEntries] = useState([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const load = useCallback(async (qs = "") => {
    const r = await fetch(`/api/admin/h1${qs ? `?${qs}` : ""}`);
    if (r.status === 401) return (location.href = "/admin/login");
    const data = await r.json();
    if (Array.isArray(data)) setEntries(data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => {
    const qty = entries.reduce((s, e) => s + Number(e.qty || 0), 0);
    const patients = new Set(entries.map((e) => String(e.patientName || "").trim().toLowerCase()).filter(Boolean)).size;
    const meds = new Set(entries.map((e) => String(e.medicineName || "").trim().toLowerCase()).filter(Boolean)).size;
    return { count: entries.length, qty, patients, meds };
  }, [entries]);

  const query = new URLSearchParams();
  if (from) query.set("from", from);
  if (to) query.set("to", to);
  const qs = query.toString();
  const pageRows = entries.slice((page - 1) * pageSize, page * pageSize);

  return (
    <AdminShell
      title="Schedule H1 Register"
      subtitle="Rule 65(3)(h) statutory ledger — retained for 3+ years, non-deletable."
      actions={
        <>
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-800 hover:bg-gray-50">
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
          <a href={`/api/admin/export-h1${qs ? `?${qs}` : ""}`} className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-3.5 py-2 text-xs font-semibold text-white hover:bg-forest-light">
            <Download className="h-3.5 w-3.5" /> Export CSV
          </a>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-white p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500">
            <BookOpenCheck className="h-3.5 w-3.5 text-forest" /> Total H1 Entries
          </div>
          <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{stats.count}</div>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50/40 p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-red-800">
            <Package className="h-3.5 w-3.5" /> Units Dispensed
          </div>
          <div className="mt-1 text-xl font-bold text-red-950 tabular-nums">{stats.qty}</div>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500">
            <Users className="h-3.5 w-3.5 text-forest" /> Unique Patients
          </div>
          <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{stats.patients}</div>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500">
            <Pill className="h-3.5 w-3.5 text-forest" /> Unique Medicines
          </div>
          <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{stats.meds}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-2 text-xs noprint">
        <label className="space-y-1 font-semibold text-gray-700">
          From
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="block rounded-lg border border-gray-200 bg-white px-2.5 py-1.5" />
        </label>
        <label className="space-y-1 font-semibold text-gray-700">
          To
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="block rounded-lg border border-gray-200 bg-white px-2.5 py-1.5" />
        </label>
        <button type="button" onClick={() => { setPage(1); load(qs); }} className="rounded-lg bg-forest px-4 py-2 font-semibold text-white">Filter</button>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-left text-xs">
            <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
              <tr>
                <th className="px-3 py-3">Sr.</th>
                <th className="px-3 py-3">Date</th>
                <th className="px-3 py-3">Prescriber</th>
                <th className="px-3 py-3">Patient</th>
                <th className="px-3 py-3">Medicine / Batch</th>
                <th className="px-3 py-3 text-center">Qty</th>
                <th className="px-3 py-3">Invoice</th>
                <th className="px-3 py-3">Verified By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {!pageRows.length ? (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-gray-500">No Schedule H1 entries yet.</td></tr>
              ) : (
                pageRows.map((e) => (
                  <tr key={e._id}>
                    <td className="px-3 py-2.5 font-mono font-semibold">{e.serialNo}</td>
                    <td className="whitespace-nowrap px-3 py-2.5">{formatDateIN(e.supplyDate)}</td>
                    <td className="px-3 py-2.5"><div className="font-semibold">{e.prescriberName}</div><div className="text-gray-500">{e.prescriberAddress}</div></td>
                    <td className="px-3 py-2.5"><div className="font-semibold">{e.patientName}</div><div className="text-gray-500">{e.patientAddress}</div></td>
                    <td className="px-3 py-2.5"><div className="font-semibold text-gray-900">{e.medicineName}</div><div className="text-gray-500">{e.batchNo || "—"} {e.expiryDate && `· ${e.expiryDate}`}</div></td>
                    <td className="px-3 py-2.5 text-center font-bold tabular-nums">{e.qty}</td>
                    <td className="px-3 py-2.5 font-mono">{e.invoiceNo || "—"}</td>
                    <td className="px-3 py-2.5">{e.verifiedBy || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination total={entries.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(n) => { setPageSize(n); setPage(1); }} />
      </div>
    </AdminShell>
  );
}
