"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Download,
  FileSpreadsheet,
  FileJson,
  Printer,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  ShieldAlert,
  CalendarClock,
  IndianRupee,
  Package,
  Scale,
} from "lucide-react";
import AdminShell from "../../components/admin/AdminShell";
import CaPrintReport from "../../components/admin/CaPrintReport";
import { formatINR } from "../../../lib/validate";

function pad(n) {
  return String(n).padStart(2, "0");
}

function monthRange(offset = 0) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + offset;
  const start = new Date(y, m, 1);
  const end = new Date(y, m + 1, 0);
  return {
    from: `${start.getFullYear()}-${pad(start.getMonth() + 1)}-01`,
    to: `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}`,
  };
}

function quarterRange(q) {
  const now = new Date();
  const fyStart = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  const map = {
    Q1: [`${fyStart}-04-01`, `${fyStart}-06-30`],
    Q2: [`${fyStart}-07-01`, `${fyStart}-09-30`],
    Q3: [`${fyStart}-10-01`, `${fyStart}-12-31`],
    Q4: [`${fyStart + 1}-01-01`, `${fyStart + 1}-03-31`],
    FY: [`${fyStart}-04-01`, `${fyStart + 1}-03-31`],
  };
  const [from, to] = map[q] || map.FY;
  return { from, to };
}

const TABS = [
  { id: "summary", label: "GSTR-3B Full" },
  { id: "gstr1", label: "GSTR-1 (B2CS · HSN · T13)" },
  { id: "sales", label: "Sales Register" },
  { id: "purchases", label: "Purchase / ITC (2B)" },
  { id: "incometax", label: "Income Tax & Audit" },
  { id: "alerts", label: "Cash Alerts (40A(3)/269ST)" },
  { id: "stock", label: "Stock & Creditors" },
  { id: "recon", label: "Reconciliation & Dates" },
];

export default function GstReportsPage() {
  const initial = monthRange(0);
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [preset, setPreset] = useState("this-month");
  const [tab, setTab] = useState("summary");
  const [printMode, setPrintMode] = useState("all");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams();
      if (from) qs.set("from", from);
      if (to) qs.set("to", to);
      const r = await fetch(`/api/admin/gst-report?${qs.toString()}`);
      if (r.status === 401) {
        location.href = "/admin/login";
        return;
      }
      const data = await r.json();
      if (!r.ok) setError(data.error || "Failed to load CA report.");
      else setReport(data);
    } catch {
      setError("Network error while generating CA & GST report.");
    }
    setLoading(false);
  }, [from, to]);

  useEffect(() => {
    load();
  }, [load]);

  function applyPreset(id) {
    setPreset(id);
    if (id === "this-month") {
      const r = monthRange(0);
      setFrom(r.from);
      setTo(r.to);
    } else if (id === "last-month") {
      const r = monthRange(-1);
      setFrom(r.from);
      setTo(r.to);
    } else if (id === "all") {
      setFrom("");
      setTo("");
    } else {
      const r = quarterRange(id);
      setFrom(r.from);
      setTo(r.to);
    }
  }

  function triggerPrint(mode) {
    setPrintMode(mode);
    // Allow React to mount/update the print-only section before invoking browser PDF dialog
    requestAnimationFrame(() => {
      setTimeout(() => window.print(), 80);
    });
  }

  const exportUrl = (fmt) => {
    const qs = new URLSearchParams({ format: fmt });
    if (from) qs.set("from", from);
    if (to) qs.set("to", to);
    return `/api/admin/export-gst?${qs.toString()}`;
  };

  const alertsTotal =
    (report?.incomeTax?.section40A3?.count || 0) +
    (report?.incomeTax?.section269ST?.count || 0);

  return (
    <AdminShell
      title="GST Filing & Income Tax (CA Suite)"
      subtitle="GSTR-1 Phase-3 (Table 12B/13), full GSTR-3B (3.1–6.1), Income Tax (44AB/44AD/40A(3)/269ST), ICDS II Stock Valuation, 11-Sheet Excel & PDF Packs."
      actions={
        <>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-800 hover:bg-gray-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
          <button
            type="button"
            onClick={() => triggerPrint("all")}
            disabled={!report}
            className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-3 py-2 text-xs font-semibold text-white hover:bg-forest-light disabled:opacity-50"
          >
            <Printer className="h-3.5 w-3.5" /> Full CA Pack PDF
          </button>
        </>
      }
    >
      {/* Print-Only Dedicated A4 CA PDF Pack */}
      <CaPrintReport report={report} mode={printMode} />

      {/* On-Screen Interactive Workspace (Hidden in Print) */}
      <div className="space-y-5 print:hidden">
        {/* Period Picker + Exports */}
        <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "this-month", label: "This Month" },
                { id: "last-month", label: "Last Month" },
                { id: "Q1", label: "Q1 (Apr–Jun)" },
                { id: "Q2", label: "Q2 (Jul–Sep)" },
                { id: "Q3", label: "Q3 (Oct–Dec)" },
                { id: "Q4", label: "Q4 (Jan–Mar)" },
                { id: "FY", label: "Full FY" },
                { id: "all", label: "All Time" },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    preset === p.id
                      ? "border-forest bg-forest text-white"
                      : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="flex items-center gap-1.5 font-medium text-gray-600">
                From
                <input
                  type="date"
                  value={from}
                  onChange={(e) => {
                    setPreset("custom");
                    setFrom(e.target.value);
                  }}
                  className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs"
                />
              </label>
              <label className="flex items-center gap-1.5 font-medium text-gray-600">
                To
                <input
                  type="date"
                  value={to}
                  onChange={(e) => {
                    setPreset("custom");
                    setTo(e.target.value);
                  }}
                  className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs"
                />
              </label>
            </div>
          </div>

          {/* Primary Downloads: Excel + Portal JSON + PDF Print Modes */}
          <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
            <a
              href={exportUrl("excel")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-3.5 py-2 text-xs font-semibold text-white hover:bg-forest-light"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> CA Excel (11 Sheets)
            </a>
            <a
              href={exportUrl("gstr1-json")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-forest bg-emerald-50 px-3 py-2 text-xs font-semibold text-forest hover:bg-emerald-100"
            >
              <FileJson className="h-3.5 w-3.5" /> GSTR-1 JSON
            </a>
            <a
              href={exportUrl("gstr3b-json")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-forest bg-emerald-50 px-3 py-2 text-xs font-semibold text-forest hover:bg-emerald-100"
            >
              <FileJson className="h-3.5 w-3.5" /> GSTR-3B JSON
            </a>
            <a
              href={exportUrl("ca-json")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-800 hover:bg-gray-50"
            >
              <FileJson className="h-3.5 w-3.5" /> Full CA JSON
            </a>

            <span className="hidden text-gray-300 sm:inline">|</span>

            <button
              type="button"
              onClick={() => triggerPrint("gstr3b")}
              disabled={!report}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-100 disabled:opacity-50"
            >
              <Printer className="h-3.5 w-3.5" /> GSTR-3B PDF
            </button>
            <button
              type="button"
              onClick={() => triggerPrint("gstr1")}
              disabled={!report}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-100 disabled:opacity-50"
            >
              <Printer className="h-3.5 w-3.5" /> GSTR-1 PDF
            </button>
            <button
              type="button"
              onClick={() => triggerPrint("incometax")}
              disabled={!report}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-100 disabled:opacity-50"
            >
              <Printer className="h-3.5 w-3.5" /> Income Tax PDF
            </button>
          </div>

          {/* Flat CSVs Row */}
          <div className="flex flex-wrap items-center gap-1.5 border-t border-gray-100 pt-2.5">
            <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-gray-400">CSVs:</span>
            {[
              { id: "sales-csv", label: "Sales" },
              { id: "purchases-csv", label: "Purchase / ITC" },
              { id: "gstr3b-csv", label: "GSTR-3B" },
              { id: "hsn-csv", label: "HSN T12" },
              { id: "b2cs-csv", label: "B2CS" },
              { id: "stock-csv", label: "Closing Stock" },
              { id: "alerts-csv", label: "Cash Alerts" },
              { id: "creditors-csv", label: "Creditors" },
              { id: "debtors-csv", label: "Debtors" },
            ].map((c) => (
              <a
                key={c.id}
                href={exportUrl(c.id)}
                className="inline-flex items-center gap-1 rounded-md border border-gray-200 px-2 py-1 text-[11px] font-medium text-gray-700 hover:bg-gray-50"
              >
                <Download className="h-3 w-3" /> {c.label}
              </a>
            ))}
          </div>
        </div>

        {/* Compliance Alerts Strip */}
        {report && (!report.meta.gstinValid || !report.meta.panValid || report.inputItc.missingSupplierGstinBills > 0 || alertsTotal > 0 || !report.reconciliation.hsnMatchesB2cs) && (
          <div className="grid gap-2 sm:grid-cols-2">
            {(!report.meta.gstinValid || !report.meta.panValid) && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                  <span>
                    {!report.meta.gstinValid ? "GSTIN missing/placeholder" : ""}
                    {!report.meta.gstinValid && !report.meta.panValid ? " & " : ""}
                    {!report.meta.panValid ? "PAN missing/invalid" : ""}. Update before filing.
                  </span>
                </div>
                <Link href="/admin/settings" className="shrink-0 font-semibold underline">
                  Settings →
                </Link>
              </div>
            )}
            {alertsTotal > 0 && (
              <button
                type="button"
                onClick={() => setTab("alerts")}
                className="flex items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-left text-xs text-red-950 hover:bg-red-100"
              >
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-red-700" />
                  <span>
                    <strong>{alertsTotal}</strong> Income Tax cash violation(s) flagged (Sec 40A(3) / 269ST).
                  </span>
                </div>
                <span className="shrink-0 font-semibold underline">Review →</span>
              </button>
            )}
            {report.inputItc.missingSupplierGstinBills > 0 && (
              <button
                type="button"
                onClick={() => setTab("purchases")}
                className="flex items-center justify-between gap-2 rounded-xl border border-orange-300 bg-orange-50 p-3 text-left text-xs text-orange-950 hover:bg-orange-100"
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-orange-700" />
                  <span>
                    <strong>{report.inputItc.missingSupplierGstinBills}</strong> purchase bill(s) lack valid supplier GSTIN ({formatINR(report.inputItc.unverifiedItc)} ITC at risk).
                  </span>
                </div>
                <span className="shrink-0 font-semibold underline">Check →</span>
              </button>
            )}
            {!report.reconciliation.hsnMatchesB2cs && (
              <button
                type="button"
                onClick={() => setTab("recon")}
                className="flex items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-left text-xs text-red-950"
              >
                <div className="flex items-center gap-2">
                  <Scale className="h-4 w-4 shrink-0 text-red-700" />
                  <span>Table 12 HSN total differs from B2CS by ₹{report.reconciliation.taxableDiff}.</span>
                </div>
                <span className="shrink-0 font-semibold underline">Inspect →</span>
              </button>
            )}
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
            {error}
          </div>
        )}

        {loading || !report ? (
          <div className="rounded-xl border border-gray-200 bg-white p-8 text-sm text-gray-500">
            Computing GST returns, Income Tax audit ratios, and closing stock valuation...
          </div>
        ) : (
          <div className="space-y-5">
            {/* Top 5 KPI Cards */}
            <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-5">
              <div className="rounded-xl border border-gray-200 bg-white p-4">
                <div className="text-[11px] font-medium text-gray-500">Output GST (Sales)</div>
                <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{formatINR(report.outputGst.totalTax)}</div>
                <div className="mt-1 text-[11px] text-gray-500 tabular-nums">
                  {report.outputGst.invoiceCount} inv · 0% Exempt: {formatINR(report.outputGst.exemptValue)}
                </div>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                <div className="text-[11px] font-medium text-emerald-800">Input Tax Credit (2B)</div>
                <div className="mt-1 text-xl font-bold text-emerald-950 tabular-nums">{formatINR(report.inputItc.totalItc)}</div>
                <div className="mt-1 text-[11px] text-emerald-700 tabular-nums">
                  OK: {formatINR(report.inputItc.verifiedItc)}
                  {report.inputItc.unverifiedItc > 0 ? ` · Risk: ${formatINR(report.inputItc.unverifiedItc)}` : ""}
                </div>
              </div>
              <div className={`rounded-xl border p-4 ${report.gstr3b.netGstPayable >= 0 ? "border-amber-200 bg-amber-50/50" : "border-sky-200 bg-sky-50/50"}`}>
                <div className="text-[11px] font-medium text-gray-700">
                  {report.gstr3b.netGstPayable >= 0 ? "Net GST Payable" : "Excess ITC Credit"}
                </div>
                <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">
                  {formatINR(Math.abs(report.gstr3b.netGstPayable))}
                </div>
                <div className="mt-1 text-[11px] text-gray-600 tabular-nums">
                  CGST {formatINR(report.gstr3b.netCgstPayable)} · SGST {formatINR(report.gstr3b.netSgstPayable)}
                </div>
              </div>
              <div className="rounded-xl border border-gray-200 bg-white p-4">
                <div className="text-[11px] font-medium text-gray-500">Turnover (ex-GST)</div>
                <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{formatINR(report.outputGst.totalExGst)}</div>
                <div className="mt-1 text-[11px] text-gray-500">
                  44AB Limit: <strong>{report.incomeTax.section44AB.qualifiesFor10Cr ? "₹10 Cr" : "₹1 Cr"}</strong>
                </div>
              </div>
              <div className="rounded-xl border border-gray-200 bg-white p-4 col-span-2 lg:col-span-1">
                <div className="text-[11px] font-medium text-gray-500">Closing Stock (Cost)</div>
                <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{formatINR(report.incomeTax.tradingAccount.closingStockAtCost)}</div>
                <div className="mt-1 text-[11px] text-gray-500 tabular-nums">
                  Est. GP: <strong>{report.incomeTax.tradingAccount.estimatedGpPercent}%</strong> · {report.incomeTax.tradingAccount.skuCount} SKUs
                </div>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 overflow-x-auto border-b border-gray-200">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`whitespace-nowrap border-b-2 px-3.5 py-2.5 text-xs font-semibold transition flex items-center gap-1.5 ${
                    tab === t.id
                      ? "border-forest text-forest"
                      : "border-transparent text-gray-500 hover:text-gray-900"
                  }`}
                >
                  {t.label}
                  {t.id === "alerts" && alertsTotal > 0 && (
                    <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white leading-none">
                      {alertsTotal}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* TAB 1: GSTR-3B Full */}
            {tab === "summary" && (
              <div className="grid gap-5 lg:grid-cols-3">
                <section className="rounded-xl border border-gray-200 bg-white p-5 lg:col-span-2">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-sm font-bold text-gray-900">GSTR-3B Complete Tables (3.1, 3.2, 4, 5 &amp; 6.1)</h2>
                    <span className="text-[11px] font-mono text-gray-500">FP: {report.meta.filingPeriod} · POS: {report.meta.stateCode}</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs tabular-nums">
                      <thead className="bg-gray-50 text-left text-[10.5px] font-semibold uppercase text-gray-600">
                        <tr>
                          <th className="px-2.5 py-2">Table / Section</th>
                          <th className="px-2.5 py-2 text-right">Taxable</th>
                          <th className="px-2.5 py-2 text-right">CGST</th>
                          <th className="px-2.5 py-2 text-right">SGST</th>
                          <th className="px-2.5 py-2 text-right">IGST</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {[
                          report.gstr3b.table31a,
                          report.gstr3b.table31b,
                          report.gstr3b.table31c,
                          report.gstr3b.table31d,
                          report.gstr3b.table31e,
                        ].map((row) => (
                          <tr key={row.label}>
                            <td className="px-2.5 py-2 text-gray-700">{row.label}</td>
                            <td className="px-2.5 py-2 text-right font-medium">{formatINR(row.taxable)}</td>
                            <td className="px-2.5 py-2 text-right">{formatINR(row.cgst)}</td>
                            <td className="px-2.5 py-2 text-right">{formatINR(row.sgst)}</td>
                            <td className="px-2.5 py-2 text-right">{formatINR(row.igst)}</td>
                          </tr>
                        ))}
                        <tr className="bg-emerald-50/60">
                          <td className="px-2.5 py-2 font-semibold text-emerald-950">{report.gstr3b.table4A.label}</td>
                          <td className="px-2.5 py-2 text-right font-medium">{formatINR(report.inputItc.taxableValue)}</td>
                          <td className="px-2.5 py-2 text-right font-semibold text-emerald-800">{formatINR(report.gstr3b.table4A.cgst)}</td>
                          <td className="px-2.5 py-2 text-right font-semibold text-emerald-800">{formatINR(report.gstr3b.table4A.sgst)}</td>
                          <td className="px-2.5 py-2 text-right">₹0.00</td>
                        </tr>
                        <tr>
                          <td className="px-2.5 py-2 text-gray-500">{report.gstr3b.table4B.label}</td>
                          <td className="px-2.5 py-2 text-right">—</td>
                          <td className="px-2.5 py-2 text-right">₹0.00</td>
                          <td className="px-2.5 py-2 text-right">₹0.00</td>
                          <td className="px-2.5 py-2 text-right">₹0.00</td>
                        </tr>
                        <tr>
                          <td className="px-2.5 py-2 text-gray-500">{report.gstr3b.table4D.label}</td>
                          <td className="px-2.5 py-2 text-right">—</td>
                          <td className="px-2.5 py-2 text-right">₹0.00</td>
                          <td className="px-2.5 py-2 text-right">₹0.00</td>
                          <td className="px-2.5 py-2 text-right">₹0.00</td>
                        </tr>
                        <tr>
                          <td className="px-2.5 py-2 text-gray-700">{report.gstr3b.table5.label}</td>
                          <td className="px-2.5 py-2 text-right">{formatINR(report.gstr3b.table5.intraState)}</td>
                          <td colSpan={3} className="px-2.5 py-2 text-right text-gray-400">Intra-state Exempt Inward</td>
                        </tr>
                        <tr className="bg-gray-100 font-bold text-gray-900">
                          <td className="px-2.5 py-2.5">{report.gstr3b.table61.label}</td>
                          <td className="px-2.5 py-2.5 text-right">{formatINR(report.gstr3b.table61.total)}</td>
                          <td className="px-2.5 py-2.5 text-right">{formatINR(report.gstr3b.table61.cgst)}</td>
                          <td className="px-2.5 py-2.5 text-right">{formatINR(report.gstr3b.table61.sgst)}</td>
                          <td className="px-2.5 py-2.5 text-right">₹0.00</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="rounded-xl border border-gray-200 bg-white p-5 space-y-4">
                  <div>
                    <h2 className="mb-2 text-sm font-bold text-gray-900">Channel &amp; Payment Reconciliation</h2>
                    <table className="w-full text-xs tabular-nums">
                      <tbody className="divide-y divide-gray-100">
                        <tr><td className="py-2 text-gray-600">Counter (POS) ({report.channels.pos.count} bills)</td><td className="py-2 text-right font-semibold">{formatINR(report.channels.pos.total)}</td></tr>
                        <tr><td className="py-2 text-gray-600">Online Orders ({report.channels.online.count} orders)</td><td className="py-2 text-right font-semibold">{formatINR(report.channels.online.total)}</td></tr>
                        <tr><td className="py-2 text-emerald-700">Cash Collected</td><td className="py-2 text-right font-semibold text-emerald-800">{formatINR(report.payments.Cash || 0)}</td></tr>
                        <tr><td className="py-2 text-indigo-700">UPI Collected</td><td className="py-2 text-right font-semibold text-indigo-800">{formatINR(report.payments.UPI || 0)}</td></tr>
                        <tr><td className="py-2 text-sky-700">Card Collected</td><td className="py-2 text-right font-semibold text-sky-800">{formatINR(report.payments.Card || 0)}</td></tr>
                        <tr><td className="py-2 text-amber-700">COD (Pending Settlement)</td><td className="py-2 text-right font-semibold text-amber-800">{formatINR(report.payments.COD || 0)}</td></tr>
                        <tr><td className="py-2 text-gray-600">Delivery Charges</td><td className="py-2 text-right font-medium">{formatINR(report.outputGst.deliveryCharges)}</td></tr>
                        <tr><td className="py-2 text-gray-600">Total Discounts Given</td><td className="py-2 text-right font-medium">{formatINR(report.outputGst.discount)}</td></tr>
                      </tbody>
                    </table>
                  </div>
                  <div className="flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-[11px] text-emerald-900">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    <span>
                      <strong>{report.meta.fyLabel}</strong> · Always match Table 4(A) ITC against your CA&apos;s GSTR-2B before offsetting tax on the GST Portal.
                    </span>
                  </div>
                </section>
              </div>
            )}

            {/* TAB 2: GSTR-1 Complete (B2CS + HSN Table 12A/12B + Table 13 Docs) */}
            {tab === "gstr1" && (
              <div className="space-y-5">
                <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                  <div className="border-b border-gray-100 px-4 py-3 flex items-center justify-between">
                    <h2 className="text-sm font-bold text-gray-900">Table 7 — B2CS Rate-Wise Summary</h2>
                    <span className="text-[11px] text-gray-500">INTRA · Place of Supply {report.meta.stateCode}</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200 text-left text-xs tabular-nums">
                      <thead className="bg-gray-50 text-[11px] font-semibold uppercase text-gray-600">
                        <tr>
                          <th className="px-4 py-2.5">GST Rate</th>
                          <th className="px-4 py-2.5 text-right">Taxable Value</th>
                          <th className="px-4 py-2.5 text-right">CGST</th>
                          <th className="px-4 py-2.5 text-right">SGST</th>
                          <th className="px-4 py-2.5 text-right">Total Tax</th>
                          <th className="px-4 py-2.5 text-right">Gross Value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {!report.b2csSummary.length ? (
                          <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-500">No sales in this period.</td></tr>
                        ) : (
                          report.b2csSummary.map((r) => (
                            <tr key={r.rate}>
                              <td className="px-4 py-2.5 font-bold text-gray-900">
                                {r.rate}% {r.rate === 0 && <span className="ml-1 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800">Exempt / 3.1(c)</span>}
                              </td>
                              <td className="px-4 py-2.5 text-right">{formatINR(r.taxableValue)}</td>
                              <td className="px-4 py-2.5 text-right">{formatINR(r.cgst)}</td>
                              <td className="px-4 py-2.5 text-right">{formatINR(r.sgst)}</td>
                              <td className="px-4 py-2.5 text-right font-semibold">{formatINR(r.totalTax)}</td>
                              <td className="px-4 py-2.5 text-right font-bold">{formatINR(r.grossValue)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                  <div className="border-b border-gray-100 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-gray-900">Table 12B — HSN Summary (B2C) · Phase-3 Bifurcated</h2>
                      <p className="text-[11px] text-gray-500">
                        Table 12A (B2B): <strong>0 supplies</strong>. If GST Portal requires Table 12A on B2C-only filing, enter one nil dummy row (any valid HSN, ₹0 value).
                      </p>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${report.reconciliation.hsnMatchesB2cs ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>
                      {report.reconciliation.hsnMatchesB2cs ? "HSN == B2CS Matched" : "Check Mismatch"}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200 text-left text-xs tabular-nums">
                      <thead className="bg-gray-50 text-[11px] font-semibold uppercase text-gray-600">
                        <tr>
                          <th className="px-4 py-2.5">HSN</th>
                          <th className="px-4 py-2.5">Description</th>
                          <th className="px-4 py-2.5 text-right">Qty</th>
                          <th className="px-4 py-2.5 text-right">Rate</th>
                          <th className="px-4 py-2.5 text-right">Taxable</th>
                          <th className="px-4 py-2.5 text-right">CGST</th>
                          <th className="px-4 py-2.5 text-right">SGST</th>
                          <th className="px-4 py-2.5 text-right">Total</th>
                          <th className="px-4 py-2.5">Portal Check</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {!report.hsnB2cSummary.length ? (
                          <tr><td colSpan={9} className="px-4 py-8 text-center text-gray-500">No HSN data in this period.</td></tr>
                        ) : (
                          report.hsnB2cSummary.map((h) => (
                            <tr key={`${h.hsn}-${h.rate}`}>
                              <td className="px-4 py-2.5 font-mono font-bold text-gray-900">{h.hsn}</td>
                              <td className="px-4 py-2.5 text-gray-700">{h.description}</td>
                              <td className="px-4 py-2.5 text-right">{h.qty}</td>
                              <td className="px-4 py-2.5 text-right">{h.rate}%</td>
                              <td className="px-4 py-2.5 text-right">{formatINR(h.taxableValue)}</td>
                              <td className="px-4 py-2.5 text-right">{formatINR(h.cgst)}</td>
                              <td className="px-4 py-2.5 text-right">{formatINR(h.sgst)}</td>
                              <td className="px-4 py-2.5 text-right font-bold">{formatINR(h.totalValue)}</td>
                              <td className="px-4 py-2.5 text-[11px]">
                                {h.digitWarning ? (
                                  <span className={h.hsn.length < 4 ? "font-bold text-red-700" : "text-amber-700"}>
                                    {h.digitWarning}
                                  </span>
                                ) : (
                                  <span className="text-emerald-700 font-medium">OK (6+ digits)</span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="rounded-xl border border-gray-200 bg-white p-5">
                  <h2 className="mb-3 text-sm font-bold text-gray-900">Table 13 — Documents Issued Summary (Mandatory)</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs tabular-nums">
                      <thead className="bg-gray-50 text-left text-[11px] font-semibold uppercase text-gray-600">
                        <tr>
                          <th className="px-4 py-2.5">Nature of Document</th>
                          <th className="px-4 py-2.5">Sr. No. From</th>
                          <th className="px-4 py-2.5">Sr. No. To</th>
                          <th className="px-4 py-2.5 text-right">Total</th>
                          <th className="px-4 py-2.5 text-right">Cancelled</th>
                          <th className="px-4 py-2.5 text-right">Net Issued</th>
                          <th className="px-4 py-2.5 text-right">Edited / Returned</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-t border-gray-100">
                          <td className="px-4 py-3 font-medium text-gray-900">{report.docSummary.nature}</td>
                          <td className="px-4 py-3 font-mono">{report.docSummary.fromSerial}</td>
                          <td className="px-4 py-3 font-mono">{report.docSummary.toSerial}</td>
                          <td className="px-4 py-3 text-right">{report.docSummary.totalNumber}</td>
                          <td className="px-4 py-3 text-right text-red-700">{report.docSummary.cancelled}</td>
                          <td className="px-4 py-3 text-right font-bold text-emerald-800">{report.docSummary.netIssued}</td>
                          <td className="px-4 py-3 text-right font-semibold text-amber-700">{report.docSummary.editedOrReturned}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {/* TAB 3: Sales Register */}
            {tab === "sales" && (
              <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200 text-left text-xs tabular-nums">
                    <thead className="bg-gray-50 text-[11px] font-semibold uppercase text-gray-600">
                      <tr>
                        <th className="px-3 py-3">Invoice</th>
                        <th className="px-3 py-3">Date</th>
                        <th className="px-3 py-3">Channel</th>
                        <th className="px-3 py-3">Customer</th>
                        <th className="px-3 py-3">Payment</th>
                        <th className="px-3 py-3 text-right">Taxable</th>
                        <th className="px-3 py-3 text-right">Exempt</th>
                        <th className="px-3 py-3 text-right">CGST</th>
                        <th className="px-3 py-3 text-right">SGST</th>
                        <th className="px-3 py-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {!report.salesRegister.length ? (
                        <tr><td colSpan={10} className="px-4 py-8 text-center text-gray-500">No sales invoices in this period.</td></tr>
                      ) : (
                        report.salesRegister.map((s) => (
                          <tr key={s.invoiceNo}>
                            <td className="px-3 py-2.5 font-mono font-semibold text-gray-900">
                              {s.invoiceNo}
                              {s.edited && <span className="ml-1 rounded bg-amber-100 px-1 py-0.5 text-[9px] font-sans font-bold text-amber-800">Edited</span>}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 text-gray-500">{s.date}</td>
                            <td className="px-3 py-2.5">{s.channel}</td>
                            <td className="px-3 py-2.5">{s.customerName}</td>
                            <td className="px-3 py-2.5">{s.paymentMethod} ({s.paymentStatus})</td>
                            <td className="px-3 py-2.5 text-right">{formatINR(s.taxableValue)}</td>
                            <td className="px-3 py-2.5 text-right text-sky-700">{s.exemptValue > 0 ? formatINR(s.exemptValue) : "—"}</td>
                            <td className="px-3 py-2.5 text-right">{formatINR(s.cgst)}</td>
                            <td className="px-3 py-2.5 text-right">{formatINR(s.sgst)}</td>
                            <td className="px-3 py-2.5 text-right font-bold">{formatINR(s.invoiceTotal)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 4: Purchases / ITC (GSTR-2B) */}
            {tab === "purchases" && (
              <div className="space-y-4">
                {report.purchaseRateSummary.length > 0 && (
                  <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                    <div className="border-b border-gray-100 px-4 py-2.5 text-xs font-bold text-gray-900">
                      Purchase GST Rate Breakup (for GSTR-2B Tally)
                    </div>
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200 text-xs tabular-nums">
                        <thead className="bg-gray-50 text-left text-[10.5px] font-semibold uppercase text-gray-600">
                          <tr>
                            <th className="px-4 py-2">Rate</th>
                            <th className="px-4 py-2 text-right">Taxable</th>
                            <th className="px-4 py-2 text-right">CGST</th>
                            <th className="px-4 py-2 text-right">SGST</th>
                            <th className="px-4 py-2 text-right">Total ITC</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {report.purchaseRateSummary.map((r) => (
                            <tr key={r.rate}>
                              <td className="px-4 py-2 font-bold">{r.rate}%</td>
                              <td className="px-4 py-2 text-right">{formatINR(r.taxableValue)}</td>
                              <td className="px-4 py-2 text-right">{formatINR(r.cgst)}</td>
                              <td className="px-4 py-2 text-right">{formatINR(r.sgst)}</td>
                              <td className="px-4 py-2 text-right font-semibold text-emerald-700">{formatINR(r.totalTax)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200 text-left text-xs tabular-nums">
                      <thead className="bg-gray-50 text-[11px] font-semibold uppercase text-gray-600">
                        <tr>
                          <th className="px-3 py-3">Bill No</th>
                          <th className="px-3 py-3">Date</th>
                          <th className="px-3 py-3">Supplier</th>
                          <th className="px-3 py-3">GSTIN</th>
                          <th className="px-3 py-3">Mode</th>
                          <th className="px-3 py-3 text-right">Taxable</th>
                          <th className="px-3 py-3 text-right">ITC</th>
                          <th className="px-3 py-3 text-right">Total</th>
                          <th className="px-3 py-3 text-right">Due</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {!report.purchaseRegister.length ? (
                          <tr><td colSpan={9} className="px-4 py-8 text-center text-gray-500">No purchase bills in this period.</td></tr>
                        ) : (
                          report.purchaseRegister.map((p, idx) => (
                            <tr key={`${p.billNo}-${idx}`} className={!p.gstinValid ? "bg-amber-50/40" : ""}>
                              <td className="px-3 py-2.5 font-mono font-semibold text-gray-900">{p.billNo}</td>
                              <td className="whitespace-nowrap px-3 py-2.5 text-gray-500">{p.billDate}</td>
                              <td className="px-3 py-2.5">{p.supplierName}</td>
                              <td className="px-3 py-2.5 font-mono text-[11px]">
                                {p.gstinValid ? (
                                  <span className="text-emerald-800">{p.supplierGstin}</span>
                                ) : (
                                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-sans font-semibold text-amber-900">
                                    {p.supplierGstin || "Missing"}
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2.5">{p.paymentMethod}</td>
                              <td className="px-3 py-2.5 text-right">{formatINR(p.taxableValue)}</td>
                              <td className="px-3 py-2.5 text-right font-semibold text-emerald-700">{formatINR(p.totalGst)}</td>
                              <td className="px-3 py-2.5 text-right font-bold">{formatINR(p.billTotal)}</td>
                              <td className="px-3 py-2.5 text-right text-amber-800">{p.balanceDue > 0 ? formatINR(p.balanceDue) : "Paid"}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: Income Tax & Audit (44AB / 44AD / Trading Account) */}
            {tab === "incometax" && (
              <div className="space-y-5">
                <div className="grid gap-5 lg:grid-cols-2">
                  {/* Section 44AB */}
                  <section className="rounded-xl border border-gray-200 bg-white p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                        <Scale className="h-4 w-4 text-forest" /> Section 44AB — Tax Audit Tracker
                      </h2>
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        report.incomeTax.section44AB.status === "AUDIT_REQUIRED"
                          ? "bg-red-100 text-red-800"
                          : report.incomeTax.section44AB.status === "PROJECTED_AUDIT"
                            ? "bg-amber-100 text-amber-900"
                            : "bg-emerald-100 text-emerald-800"
                      }`}>
                        {report.incomeTax.section44AB.status.replace(/_/g, " ")}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
                      <div className="rounded-lg bg-gray-50 p-3">
                        <div className="text-gray-500">Period Turnover (ex-GST)</div>
                        <div className="mt-0.5 text-base font-bold text-gray-900">{formatINR(report.incomeTax.section44AB.periodTurnoverExGst)}</div>
                        <div className="text-[10.5px] text-gray-500">Over {report.incomeTax.section44AB.spanDays} day(s)</div>
                      </div>
                      <div className="rounded-lg bg-gray-50 p-3">
                        <div className="text-gray-500">Projected Annualized</div>
                        <div className="mt-0.5 text-base font-bold text-gray-900">{formatINR(report.incomeTax.section44AB.annualizedTurnover)}</div>
                        <div className="text-[10.5px] text-gray-500">
                          Limit: <strong>{report.incomeTax.section44AB.qualifiesFor10Cr ? "₹10 Cr" : "₹1 Cr"}</strong>
                        </div>
                      </div>
                    </div>

                    {/* 5% Cash Bars */}
                    <div className="space-y-2.5 pt-1 text-xs">
                      {[
                        {
                          label: "Cash Receipts % (≤ 5% required for ₹10 Cr)",
                          pct: report.incomeTax.section44AB.cashReceiptPct,
                          amount: report.incomeTax.section44AB.cashReceipts,
                        },
                        {
                          label: "Cash Supplier Payments % (≤ 5% required for ₹10 Cr)",
                          pct: report.incomeTax.section44AB.cashPaymentPct,
                          amount: report.incomeTax.section44AB.cashPayments,
                        },
                      ].map((bar) => (
                        <div key={bar.label}>
                          <div className="flex justify-between mb-1">
                            <span className="text-gray-700 font-medium">{bar.label}</span>
                            <span className={`font-bold tabular-nums ${bar.pct <= 5 ? "text-emerald-700" : "text-red-700"}`}>
                              {bar.pct}% ({formatINR(bar.amount)})
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${bar.pct <= 5 ? "bg-emerald-600" : "bg-red-500"}`}
                              style={{ width: `${Math.min(100, bar.pct)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Section 44AD */}
                  <section className="rounded-xl border border-gray-200 bg-white p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                        <IndianRupee className="h-4 w-4 text-forest" /> Section 44AD — Presumptive Tax
                      </h2>
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${report.incomeTax.section44AD.eligible ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>
                        {report.incomeTax.section44AD.eligible ? `Eligible ≤ ₹${report.incomeTax.section44AD.maxLimit === 30000000 ? "3" : "2"} Cr` : "Exceeds Limit"}
                      </span>
                    </div>
                    <table className="w-full text-xs tabular-nums">
                      <tbody className="divide-y divide-gray-100">
                        <tr>
                          <td className="py-2 text-gray-600">Digital Receipts ({formatINR(report.incomeTax.section44AB.digitalReceipts)}) × 6%</td>
                          <td className="py-2 text-right font-semibold text-emerald-800">{formatINR(report.incomeTax.section44AD.digitalProfit6Pct)}</td>
                        </tr>
                        <tr>
                          <td className="py-2 text-gray-600">Cash Receipts ({formatINR(report.incomeTax.section44AB.cashReceipts)}) × 8%</td>
                          <td className="py-2 text-right font-semibold text-amber-800">{formatINR(report.incomeTax.section44AD.cashProfit8Pct)}</td>
                        </tr>
                        <tr>
                          <td className="py-2 text-gray-500">Unsettled COD (excluded until collected)</td>
                          <td className="py-2 text-right text-gray-500">{formatINR(report.incomeTax.section44AB.unsettledCod)}</td>
                        </tr>
                        <tr className="bg-emerald-50 font-bold text-emerald-950">
                          <td className="py-2.5 pl-2">Minimum Deemed Profit ({report.incomeTax.section44AD.effectiveMarginPct}%)</td>
                          <td className="py-2.5 pr-2 text-right">{formatINR(report.incomeTax.section44AD.minPresumptiveProfit)}</td>
                        </tr>
                      </tbody>
                    </table>
                    <p className="text-[11px] text-gray-500">{report.incomeTax.section44AD.note}</p>
                  </section>
                </div>

                {/* Trading Account & Gross Profit */}
                <section className="rounded-xl border border-gray-200 bg-white p-5">
                  <h2 className="mb-3 text-sm font-bold text-gray-900">Simplified Trading Account &amp; Gross Profit (ICDS II / Sec 44AA)</h2>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 text-xs tabular-nums">
                    <div className="rounded-lg border border-gray-100 bg-gray-50 p-3">
                      <div className="text-gray-500">Sales (ex-GST)</div>
                      <div className="mt-1 text-base font-bold text-gray-900">{formatINR(report.incomeTax.tradingAccount.salesExGst)}</div>
                    </div>
                    <div className="rounded-lg border border-gray-100 bg-gray-50 p-3">
                      <div className="text-gray-500">Purchases (ex-GST)</div>
                      <div className="mt-1 text-base font-bold text-gray-900">{formatINR(report.incomeTax.tradingAccount.purchasesExGst)}</div>
                    </div>
                    <div className="rounded-lg border border-gray-100 bg-gray-50 p-3">
                      <div className="text-gray-500">Closing Stock (Cost)</div>
                      <div className="mt-1 text-base font-bold text-emerald-800">{formatINR(report.incomeTax.tradingAccount.closingStockAtCost)}</div>
                    </div>
                    <div className="rounded-lg border border-gray-100 bg-gray-50 p-3">
                      <div className="text-gray-500">Closing Stock (MRP)</div>
                      <div className="mt-1 text-base font-bold text-gray-700">{formatINR(report.incomeTax.tradingAccount.closingStockAtMrp)}</div>
                    </div>
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                      <div className="text-emerald-800">Est. Gross Profit*</div>
                      <div className="mt-1 text-base font-bold text-emerald-950">
                        {formatINR(report.incomeTax.tradingAccount.estimatedGrossProfit)} ({report.incomeTax.tradingAccount.estimatedGpPercent}%)
                      </div>
                    </div>
                  </div>
                  <p className="mt-3 text-[11px] text-gray-500">
                    * {report.incomeTax.tradingAccount.note} Actual cost/PTR used for <strong>{report.incomeTax.tradingAccount.costActualCount}</strong> SKUs; 78% MRP ex-GST estimate used for <strong>{report.incomeTax.tradingAccount.costFallbackCount}</strong> SKUs.
                  </p>
                </section>
              </div>
            )}

            {/* TAB 6: Cash Violation Alerts (40A(3) & 269ST) */}
            {tab === "alerts" && (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className={`rounded-xl border p-4 ${report.incomeTax.section40A3.count ? "border-red-300 bg-red-50" : "border-emerald-200 bg-emerald-50/60"}`}>
                    <div className="text-xs font-bold text-gray-900">Section 40A(3) — Cash Purchases &gt; ₹10,000 / Day</div>
                    <div className="mt-1 text-2xl font-bold tabular-nums text-gray-900">{report.incomeTax.section40A3.count} Flagged</div>
                    <div className="mt-1 text-[11px] text-gray-600">
                      100% expense disallowance risk: <strong>{formatINR(report.incomeTax.section40A3.totalRisk)}</strong>
                    </div>
                  </div>
                  <div className={`rounded-xl border p-4 ${report.incomeTax.section269ST.count ? "border-red-300 bg-red-50" : "border-emerald-200 bg-emerald-50/60"}`}>
                    <div className="text-xs font-bold text-gray-900">Section 269ST — Cash Receipts ≥ ₹2,00,000</div>
                    <div className="mt-1 text-2xl font-bold tabular-nums text-gray-900">{report.incomeTax.section269ST.count} Flagged</div>
                    <div className="mt-1 text-[11px] text-gray-600">
                      100% penalty risk u/s 271DA: <strong>{formatINR(report.incomeTax.section269ST.totalPenaltyRisk)}</strong>
                    </div>
                  </div>
                </div>

                {alertsTotal === 0 ? (
                  <div className="rounded-xl border border-emerald-200 bg-white p-8 text-center">
                    <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
                    <div className="mt-2 text-sm font-bold text-gray-900">Clean Cash Compliance</div>
                    <p className="mt-1 text-xs text-gray-500">
                      No Section 40A(3) (&gt; ₹10,000 cash purchase/day) or Section 269ST (≥ ₹2,00,000 cash receipt) violations detected in this period.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-red-200 bg-white">
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200 text-left text-xs tabular-nums">
                        <thead className="bg-red-50 text-[11px] font-semibold uppercase text-red-900">
                          <tr>
                            <th className="px-4 py-2.5">Section</th>
                            <th className="px-4 py-2.5">Date</th>
                            <th className="px-4 py-2.5">Party</th>
                            <th className="px-4 py-2.5">Bill / Invoice Refs</th>
                            <th className="px-4 py-2.5 text-right">Cash Amount</th>
                            <th className="px-4 py-2.5 text-right">Risk Exposure</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {report.incomeTax.section40A3.alerts.map((a, i) => (
                            <tr key={`a-${i}`}>
                              <td className="px-4 py-2.5 font-bold text-red-700">Sec 40A(3)</td>
                              <td className="px-4 py-2.5">{a.date}</td>
                              <td className="px-4 py-2.5 font-medium">{a.party}</td>
                              <td className="px-4 py-2.5 font-mono">{a.refs}</td>
                              <td className="px-4 py-2.5 text-right font-bold">{formatINR(a.amount)}</td>
                              <td className="px-4 py-2.5 text-right text-red-700 font-semibold">{formatINR(a.disallowedRisk)} disallowed</td>
                            </tr>
                          ))}
                          {report.incomeTax.section269ST.alerts.map((a, i) => (
                            <tr key={`b-${i}`}>
                              <td className="px-4 py-2.5 font-bold text-red-700">Sec 269ST</td>
                              <td className="px-4 py-2.5">{a.date}</td>
                              <td className="px-4 py-2.5 font-medium">{a.party} {a.phone ? `(${a.phone})` : ""}</td>
                              <td className="px-4 py-2.5 font-mono">{a.refs}</td>
                              <td className="px-4 py-2.5 text-right font-bold">{formatINR(a.amount)}</td>
                              <td className="px-4 py-2.5 text-right text-red-700 font-semibold">{formatINR(a.penaltyRisk)} penalty</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 7: Closing Stock Valuation + Sundry Creditors / Debtors */}
            {tab === "stock" && (
              <div className="space-y-5">
                <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                  <div className="border-b border-gray-100 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                      <Package className="h-4 w-4 text-forest" /> Closing Stock Valuation (ICDS II · Incl. Loose Units)
                    </h2>
                    <div className="text-xs tabular-nums text-gray-600">
                      Cost: <strong className="text-emerald-800">{formatINR(report.incomeTax.tradingAccount.closingStockAtCost)}</strong> · MRP: <strong>{formatINR(report.incomeTax.tradingAccount.closingStockAtMrp)}</strong>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200 text-left text-xs tabular-nums">
                      <thead className="bg-gray-50 text-[10.5px] font-semibold uppercase text-gray-600">
                        <tr>
                          <th className="px-3 py-2.5">Medicine</th>
                          <th className="px-3 py-2.5">HSN / Batch</th>
                          <th className="px-3 py-2.5 text-right">Stock</th>
                          <th className="px-3 py-2.5 text-right">Cost / Pack</th>
                          <th className="px-3 py-2.5">Basis</th>
                          <th className="px-3 py-2.5 text-right">Value @ Cost</th>
                          <th className="px-3 py-2.5 text-right">Value @ MRP</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {!report.incomeTax.stockValuation.length ? (
                          <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-500">No positive stock SKUs found.</td></tr>
                        ) : (
                          report.incomeTax.stockValuation.map((s, idx) => (
                            <tr key={`${s.name}-${idx}`}>
                              <td className="px-3 py-2 font-medium text-gray-900">{s.name}</td>
                              <td className="px-3 py-2 font-mono text-[11px] text-gray-500">{s.hsn}{s.batchNo ? ` · ${s.batchNo}` : ""}</td>
                              <td className="px-3 py-2 text-right">
                                {s.packs}{s.looseUnits > 0 ? ` + ${s.looseUnits} ${s.unitLabel}` : ""}
                              </td>
                              <td className="px-3 py-2 text-right">{formatINR(s.costPerPack)}</td>
                              <td className="px-3 py-2">
                                <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${s.costBasis.startsWith("Est") ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
                                  {s.costBasis}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-right font-bold text-gray-900">{formatINR(s.stockValueCost)}</td>
                              <td className="px-3 py-2 text-right text-gray-600">{formatINR(s.stockValueMrp)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                <div className="grid gap-5 lg:grid-cols-2">
                  <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                    <div className="border-b border-gray-100 px-4 py-3 flex items-center justify-between">
                      <h2 className="text-sm font-bold text-gray-900">Sundry Creditors (Unpaid Suppliers)</h2>
                      <span className="text-xs font-bold text-amber-800 tabular-nums">{formatINR(report.incomeTax.totalCreditors)}</span>
                    </div>
                    <table className="w-full text-xs tabular-nums">
                      <tbody className="divide-y divide-gray-100">
                        {!report.incomeTax.creditors.length ? (
                          <tr><td className="px-4 py-6 text-center text-gray-500">All supplier bills are settled.</td></tr>
                        ) : (
                          report.incomeTax.creditors.map((c) => (
                            <tr key={c.supplierName}>
                              <td className="px-4 py-2.5">
                                <div className="font-semibold text-gray-900">{c.supplierName}</div>
                                <div className="text-[10.5px] text-gray-500">{c.billsCount} bill(s) · Oldest: {c.oldestBillDate}</div>
                              </td>
                              <td className="px-4 py-2.5 text-right font-bold text-amber-800">{formatINR(c.balanceDue)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </section>

                  <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                    <div className="border-b border-gray-100 px-4 py-3 flex items-center justify-between">
                      <h2 className="text-sm font-bold text-gray-900">Sundry Debtors (Unpaid COD / Credit)</h2>
                      <span className="text-xs font-bold text-sky-800 tabular-nums">{formatINR(report.incomeTax.totalDebtors)}</span>
                    </div>
                    <table className="w-full text-xs tabular-nums">
                      <tbody className="divide-y divide-gray-100">
                        {!report.incomeTax.debtors.length ? (
                          <tr><td className="px-4 py-6 text-center text-gray-500">No pending customer receivables.</td></tr>
                        ) : (
                          report.incomeTax.debtors.map((d) => (
                            <tr key={d.invoiceNo}>
                              <td className="px-4 py-2.5">
                                <div className="font-semibold text-gray-900">{d.customerName} <span className="font-mono text-[10.5px] text-gray-500">({d.invoiceNo})</span></div>
                                <div className="text-[10.5px] text-gray-500">{d.date} · {d.paymentMethod} · {d.status}</div>
                              </td>
                              <td className="px-4 py-2.5 text-right font-bold text-sky-800">{formatINR(d.amountDue)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </section>
                </div>
              </div>
            )}

            {/* TAB 8: Pre-Filing Reconciliation & Due Dates */}
            {tab === "recon" && (
              <div className="grid gap-5 lg:grid-cols-2">
                <section className="rounded-xl border border-gray-200 bg-white p-5 space-y-2.5">
                  <h2 className="text-sm font-bold text-gray-900 mb-2">Automated Pre-Filing Checklist</h2>
                  {[
                    {
                      ok: report.meta.gstinValid,
                      label: "Store GSTIN Format Valid",
                      detail: report.meta.gstin || "Blank — update in Settings",
                    },
                    {
                      ok: report.meta.panValid,
                      label: "Business PAN Format Valid",
                      detail: report.meta.pan || "Blank — update in Settings",
                    },
                    {
                      ok: report.reconciliation.hsnMatchesB2cs,
                      label: "GSTR-1 Table 12 HSN == Table 7 B2CS",
                      detail: `Taxable diff: ₹${report.reconciliation.taxableDiff} · Tax diff: ₹${report.reconciliation.taxDiff}`,
                    },
                    {
                      ok: report.reconciliation.shortHsnCount === 0,
                      label: "All HSN Codes >= 4 Digits",
                      detail: report.reconciliation.shortHsnCount ? `${report.reconciliation.shortHsnCount} short HSN code(s)` : "All compliant for ≤ ₹5 Cr",
                    },
                    {
                      ok: report.inputItc.missingSupplierGstinBills === 0,
                      label: "Supplier GSTINs Present on Purchase Bills",
                      detail: report.inputItc.missingSupplierGstinBills ? `${report.inputItc.missingSupplierGstinBills} bill(s) need GSTIN (${formatINR(report.inputItc.unverifiedItc)} ITC at risk)` : "All suppliers have valid GSTIN",
                    },
                    {
                      ok: alertsTotal === 0,
                      label: "Cash Compliance (Sec 40A(3) & 269ST)",
                      detail: alertsTotal ? `${alertsTotal} violation(s) flagged` : "Zero violations in period",
                    },
                    {
                      ok: report.incomeTax.tradingAccount.costFallbackCount === 0,
                      label: "Actual Purchase Cost Set for All Stock SKUs",
                      detail: report.incomeTax.tradingAccount.costFallbackCount ? `${report.incomeTax.tradingAccount.costFallbackCount} SKU(s) using 78% MRP estimate` : "100% exact cost/PTR",
                    },
                  ].map((item) => (
                    <div key={item.label} className={`flex items-start justify-between gap-3 rounded-lg border p-3 text-xs ${item.ok ? "border-emerald-200 bg-emerald-50/40" : "border-amber-200 bg-amber-50/50"}`}>
                      <div className="flex items-start gap-2">
                        {item.ok ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                        ) : (
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                        )}
                        <div>
                          <div className="font-semibold text-gray-900">{item.label}</div>
                          <div className="text-[11px] text-gray-600">{item.detail}</div>
                        </div>
                      </div>
                      <span className={`shrink-0 font-bold ${item.ok ? "text-emerald-700" : "text-amber-800"}`}>
                        {item.ok ? "PASS" : "CHECK"}
                      </span>
                    </div>
                  ))}
                </section>

                <section className="rounded-xl border border-gray-200 bg-white p-5">
                  <h2 className="mb-3 text-sm font-bold text-gray-900 flex items-center gap-1.5">
                    <CalendarClock className="h-4 w-4 text-forest" /> Statutory Due Dates ({report.meta.fyLabel} / {report.meta.ayLabel})
                  </h2>
                  <div className="divide-y divide-gray-100 text-xs">
                    {report.incomeTax.dueDates.map((d) => (
                      <div key={d.compliance} className="py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-gray-900">{d.compliance}</span>
                          <span className="shrink-0 rounded bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-900">
                            {d.frequency}
                          </span>
                        </div>
                        <div className="mt-0.5 font-medium text-forest">{d.dueDate}</div>
                        <div className="text-[11px] text-gray-500">{d.notes}</div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
