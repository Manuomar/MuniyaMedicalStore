"use client";
import { useState } from "react";
import { Download, Printer, ShieldAlert } from "lucide-react";
import { formatDateIN } from "../../../lib/validate";

export default function H1Tab({ entries = [], onReload }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const query = new URLSearchParams();
  if (from) query.set("from", from);
  if (to) query.set("to", to);
  const qs = query.toString();

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4 text-xs text-red-900 flex items-start gap-2.5">
        <ShieldAlert className="h-5 w-5 shrink-0 text-red-700" />
        <div>
          <strong>Rule 65(3)(h) Schedule H1 Register (Mandatory 3-Year Retention):</strong>{" "}
          Whenever a Schedule H1 order is verified, an entry is automatically locked here.
          Records cannot be deleted to comply with Drug Inspector audits.
        </div>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3 noprint">
        <div className="flex flex-wrap items-end gap-2 text-xs">
          <label className="space-y-1 font-semibold text-forest">
            From Date
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="block rounded-lg border border-sand bg-white px-2.5 py-1.5" />
          </label>
          <label className="space-y-1 font-semibold text-forest">
            To Date
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="block rounded-lg border border-sand bg-white px-2.5 py-1.5" />
          </label>
          <button
            type="button"
            onClick={() => onReload(qs)}
            className="rounded-lg bg-forest px-3.5 py-2 font-semibold text-white hover:bg-forest-light"
          >
            Filter
          </button>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sand bg-white px-3.5 py-2 text-xs font-semibold text-forest hover:bg-cream"
          >
            <Printer className="h-3.5 w-3.5" /> Print Register
          </button>
          <a
            href={`/api/admin/export-h1${qs ? `?${qs}` : ""}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-2 text-xs font-semibold text-white hover:bg-forest-light"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </a>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-sand bg-white shadow-xs">
        <table className="min-w-full divide-y divide-sand text-left text-xs">
          <thead className="bg-ivory text-[11px] font-semibold uppercase tracking-wide text-forest">
            <tr>
              <th className="px-3 py-3">Sr.</th>
              <th className="px-3 py-3">Supply Date</th>
              <th className="px-3 py-3">Prescriber (Doctor)</th>
              <th className="px-3 py-3">Patient Name &amp; Address</th>
              <th className="px-3 py-3">Medicine / Batch / Exp</th>
              <th className="px-3 py-3 text-center">Qty</th>
              <th className="px-3 py-3">Invoice</th>
              <th className="px-3 py-3">Verified By</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand/60">
            {!entries.length ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-muted">
                  No Schedule H1 dispensing entries recorded yet.
                </td>
              </tr>
            ) : (
              entries.map((e) => (
                <tr key={e._id}>
                  <td className="px-3 py-2.5 font-mono font-semibold">{e.serialNo}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{formatDateIN(e.supplyDate)}</td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold">{e.prescriberName}</div>
                    <div className="text-muted">{e.prescriberAddress}</div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold">{e.patientName}</div>
                    <div className="text-muted">{e.patientAddress}</div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-forest">{e.medicineName}</div>
                    <div className="text-muted">{e.batchNo || "—"} {e.expiryDate && `· ${e.expiryDate}`}</div>
                  </td>
                  <td className="px-3 py-2.5 text-center font-bold">{e.qty}</td>
                  <td className="px-3 py-2.5 font-mono">{e.invoiceNo || "—"}</td>
                  <td className="px-3 py-2.5">{e.verifiedBy || "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
