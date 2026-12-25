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
} from "lucide-react";
import AdminShell from "../../components/admin/AdminShell";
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
  { id: "summary", label: "GSTR-3B & Summary" },
  { id: "b2cs", label: "GSTR-1 Rate-Wise (B2CS)" },
  { id: "hsn", label: "HSN Summary (Table 12)" },
  { id: "sales", label: "Sales Register" },
  { id: "purchases", label: "Purchase / ITC (GSTR-2B)" },
  { id: "docs", label: "Document Summary" },
];

export default function GstReportsPage() {
  const initial = monthRange(0);
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [preset, setPreset] = useState("this-month");
  const [tab, setTab] = useState("summary");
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
      if (!r.ok) setError(data.error || "Failed to load GST report.");
      else setReport(data);
    } catch {
      setError("Network error while generating GST report.");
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

  const exportUrl = (fmt) => {
    const qs = new URLSearchParams({ format: fmt });
    if (from) qs.set("from", from);
    if (to) qs.set("to", to);
    return `/api/admin/export-gst?${qs.toString()}`;
  };

  const gstinPlaceholder = !report?.meta?.gstin || report.meta.gstin.includes("XXXXX");

  return (
    <AdminShell
      title="GST Filing & CA Reports"
      subtitle="Export GSTR-1 Offline JSON, multi-sheet CA Excel Workbook, GSTR-3B & ITC reconciliation, HSN Table 12, and flat CSVs."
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
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-50"
          >
            <Printer className="h-3.5 w-3.5" /> Print PDF
          </button>
        </>
      }
    >
      {/* Period Picker + Quick Export Bar */}
      <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 noprint">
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

        {/* One-Click CA Downloads */}
        <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
          <a
            href={exportUrl("excel")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-3.5 py-2 text-xs font-semibold text-white hover:bg-forest-light"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> CA Excel Workbook (6 Sheets)
          </a>
          <a
            href={exportUrl("gstr1-json")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-forest bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-forest hover:bg-emerald-100"
          >
            <FileJson className="h-3.5 w-3.5" /> GSTR-1 JSON (Portal)
          </a>
          <a
            href={exportUrl("ca-json")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-800 hover:bg-gray-50"
          >
            <FileJson className="h-3.5 w-3.5" /> Full CA JSON
          </a>
          <span className="hidden text-gray-300 sm:inline">|</span>
          <a href={exportUrl("sales-csv")} className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
            <Download className="h-3 w-3" /> Sales CSV
          </a>
          <a href={exportUrl("purchases-csv")} className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
            <Download className="h-3 w-3" /> Purchase / ITC CSV
          </a>
          <a href={exportUrl("hsn-csv")} className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
            <Download className="h-3 w-3" /> HSN CSV
          </a>
          <a href={exportUrl("b2cs-csv")} className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
            <Download className="h-3 w-3" /> B2CS CSV
          </a>
        </div>
      </div>

      {report && gstinPlaceholder && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 noprint">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              Your GSTIN (<strong className="font-mono">{report.meta.gstin || "Blank"}</strong>) looks like a placeholder.
              Update it before uploading GSTR-1 JSON to the GST Portal.
            </span>
          </div>
          <Link href="/admin/settings" className="font-semibold underline">
            Update in Settings →
          </Link>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading || !report ? (
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-sm text-gray-500">
          Calculating GST summary...
        </div>
      ) : (
        <div className="space-y-5">
          {/* Print Heading */}
          <div className="hidden print:block border-b-2 border-gray-900 pb-3">
            <h1 className="text-xl font-bold">{report.meta.storeName} — GST Filing Report</h1>
            <p className="text-xs">
              GSTIN: {report.meta.gstin} · Period: {report.meta.from || "Start"} to {report.meta.to || "Present"} · Filing Period: {report.meta.filingPeriod}
            </p>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-xl border border-gray-200 bg-white p-4">
              <div className="text-xs font-medium text-gray-500">Output GST (Sales)</div>
              <div className="mt-1.5 text-2xl font-bold text-gray-900 tabular-nums">{formatINR(report.outputGst.totalTax)}</div>
              <div className="mt-1 text-[11px] text-gray-500 tabular-nums">
                Taxable: {formatINR(report.outputGst.taxableValue)} · {report.outputGst.invoiceCount} inv
              </div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="text-xs font-medium text-emerald-800">Input Tax Credit (Purchases)</div>
              <div className="mt-1.5 text-2xl font-bold text-emerald-950 tabular-nums">{formatINR(report.inputItc.totalItc)}</div>
              <div className="mt-1 text-[11px] text-emerald-700 tabular-nums">
                Taxable: {formatINR(report.inputItc.taxableValue)} · {report.inputItc.billCount} bills
              </div>
            </div>
            <div className={`rounded-xl border p-4 ${report.gstr3b.netGstPayable >= 0 ? "border-amber-200 bg-amber-50/50" : "border-sky-200 bg-sky-50/50"}`}>
              <div className="text-xs font-medium text-gray-700">
                {report.gstr3b.netGstPayable >= 0 ? "Net GST Payable" : "Excess ITC Credit"}
              </div>
              <div className="mt-1.5 text-2xl font-bold text-gray-900 tabular-nums">
                {formatINR(Math.abs(report.gstr3b.netGstPayable))}
              </div>
              <div className="mt-1 text-[11px] text-gray-600 tabular-nums">
                CGST {formatINR(report.gstr3b.netCgstPayable)} · SGST {formatINR(report.gstr3b.netSgstPayable)}
              </div>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-4">
              <div className="text-xs font-medium text-gray-500">Total Gross Sales</div>
              <div className="mt-1.5 text-2xl font-bold text-gray-900 tabular-nums">{formatINR(report.outputGst.grossSales)}</div>
              <div className="mt-1 text-[11px] text-gray-500 tabular-nums">
                POS {formatINR(report.channels.pos.total)} · Web {formatINR(report.channels.online.total)}
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 overflow-x-auto border-b border-gray-200 noprint">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
                  tab === t.id
                    ? "border-forest text-forest"
                    : "border-transparent text-gray-500 hover:text-gray-900"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Tab Panels */}
          {tab === "summary" && (
            <div className="grid gap-5 lg:grid-cols-2">
              <section className="rounded-xl border border-gray-200 bg-white p-5">
                <h2 className="mb-3 text-sm font-bold text-gray-900">GSTR-3B Ready Summary</h2>
                <table className="w-full text-xs tabular-nums">
                  <tbody className="divide-y divide-gray-100">
                    <tr><td className="py-2 text-gray-600">3.1(a) Outward Taxable Supplies</td><td className="py-2 text-right font-semibold">{formatINR(report.gstr3b.outwardTaxable31a)}</td></tr>
                    <tr><td className="py-2 text-gray-600">Output CGST</td><td className="py-2 text-right font-semibold">{formatINR(report.gstr3b.outwardCgst)}</td></tr>
                    <tr><td className="py-2 text-gray-600">Output SGST</td><td className="py-2 text-right font-semibold">{formatINR(report.gstr3b.outwardSgst)}</td></tr>
                    <tr><td className="py-2 text-gray-600">4(A) Eligible ITC — CGST</td><td className="py-2 text-right font-semibold text-emerald-700">{formatINR(report.gstr3b.eligibleItcCgst4A)}</td></tr>
                    <tr><td className="py-2 text-gray-600">4(A) Eligible ITC — SGST</td><td className="py-2 text-right font-semibold text-emerald-700">{formatINR(report.gstr3b.eligibleItcSgst4A)}</td></tr>
                    <tr className="bg-gray-50 font-bold text-gray-900">
                      <td className="py-2.5 pl-2">6.1 Net Tax Payable / (ITC Credit)</td>
                      <td className="py-2.5 pr-2 text-right">{formatINR(report.gstr3b.netGstPayable)}</td>
                    </tr>
                  </tbody>
                </table>
              </section>

              <section className="rounded-xl border border-gray-200 bg-white p-5 space-y-4">
                <div>
                  <h2 className="mb-2 text-sm font-bold text-gray-900">Channel &amp; Payment Reconciliation</h2>
                  <table className="w-full text-xs tabular-nums">
                    <tbody className="divide-y divide-gray-100">
                      <tr><td className="py-2 text-gray-600">Counter (POS) Sales ({report.channels.pos.count} bills)</td><td className="py-2 text-right font-semibold">{formatINR(report.channels.pos.total)}</td></tr>
                      <tr><td className="py-2 text-gray-600">Online Orders ({report.channels.online.count} orders)</td><td className="py-2 text-right font-semibold">{formatINR(report.channels.online.total)}</td></tr>
                      <tr><td className="py-2 text-emerald-700">Cash Collected</td><td className="py-2 text-right font-semibold text-emerald-800">{formatINR(report.payments.Cash || 0)}</td></tr>
                      <tr><td className="py-2 text-indigo-700">UPI Collected</td><td className="py-2 text-right font-semibold text-indigo-800">{formatINR(report.payments.UPI || 0)}</td></tr>
                      <tr><td className="py-2 text-sky-700">Card Collected</td><td className="py-2 text-right font-semibold text-sky-800">{formatINR(report.payments.Card || 0)}</td></tr>
                      <tr><td className="py-2 text-amber-700">COD (Pending Collection)</td><td className="py-2 text-right font-semibold text-amber-800">{formatINR(report.payments.COD || 0)}</td></tr>
                    </tbody>
                  </table>
                </div>
                <div className="flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-[11px] text-emerald-900">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                  <span>
                    Filing Period <strong className="font-mono">{report.meta.filingPeriod}</strong> · Place of Supply{" "}
                    <strong className="font-mono">{report.meta.stateCode}</strong>. Verify ITC against your CA&apos;s GSTR-2B before filing.
                  </span>
                </div>
              </section>
            </div>
          )}

          {tab === "b2cs" && (
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 text-left text-xs tabular-nums">
                  <thead className="bg-gray-50 text-[11px] font-semibold uppercase text-gray-600">
                    <tr>
                      <th className="px-4 py-3">GST Rate</th>
                      <th className="px-4 py-3">Supply / POS</th>
                      <th className="px-4 py-3 text-right">Taxable Value</th>
                      <th className="px-4 py-3 text-right">CGST</th>
                      <th className="px-4 py-3 text-right">SGST</th>
                      <th className="px-4 py-3 text-right">Total Tax</th>
                      <th className="px-4 py-3 text-right">Gross Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {!report.b2csSummary.length ? (
                      <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-500">No sales in this period.</td></tr>
                    ) : (
                      report.b2csSummary.map((r) => (
                        <tr key={r.rate}>
                          <td className="px-4 py-3 font-bold text-gray-900">{r.rate}%</td>
                          <td className="px-4 py-3 text-gray-600">INTRA · {report.meta.stateCode}</td>
                          <td className="px-4 py-3 text-right">{formatINR(r.taxableValue)}</td>
                          <td className="px-4 py-3 text-right">{formatINR(r.cgst)}</td>
                          <td className="px-4 py-3 text-right">{formatINR(r.sgst)}</td>
                          <td className="px-4 py-3 text-right font-semibold">{formatINR(r.totalTax)}</td>
                          <td className="px-4 py-3 text-right font-bold">{formatINR(r.grossValue)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "hsn" && (
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 text-left text-xs tabular-nums">
                  <thead className="bg-gray-50 text-[11px] font-semibold uppercase text-gray-600">
                    <tr>
                      <th className="px-4 py-3">HSN</th>
                      <th className="px-4 py-3">Sample Description</th>
                      <th className="px-4 py-3 text-right">Qty</th>
                      <th className="px-4 py-3 text-right">Rate</th>
                      <th className="px-4 py-3 text-right">Taxable</th>
                      <th className="px-4 py-3 text-right">CGST</th>
                      <th className="px-4 py-3 text-right">SGST</th>
                      <th className="px-4 py-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {!report.hsnSummary.length ? (
                      <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">No HSN data in this period.</td></tr>
                    ) : (
                      report.hsnSummary.map((h) => (
                        <tr key={`${h.hsn}-${h.rate}`}>
                          <td className="px-4 py-3 font-mono font-bold text-gray-900">{h.hsn}</td>
                          <td className="px-4 py-3 text-gray-700">{h.description}</td>
                          <td className="px-4 py-3 text-right">{h.qty}</td>
                          <td className="px-4 py-3 text-right">{h.rate}%</td>
                          <td className="px-4 py-3 text-right">{formatINR(h.taxableValue)}</td>
                          <td className="px-4 py-3 text-right">{formatINR(h.cgst)}</td>
                          <td className="px-4 py-3 text-right">{formatINR(h.sgst)}</td>
                          <td className="px-4 py-3 text-right font-bold">{formatINR(h.totalValue)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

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
                      <th className="px-3 py-3 text-right">CGST</th>
                      <th className="px-3 py-3 text-right">SGST</th>
                      <th className="px-3 py-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {!report.salesRegister.length ? (
                      <tr><td colSpan={9} className="px-4 py-8 text-center text-gray-500">No sales invoices in this period.</td></tr>
                    ) : (
                      report.salesRegister.map((s) => (
                        <tr key={s.invoiceNo}>
                          <td className="px-3 py-2.5 font-mono font-semibold text-gray-900">{s.invoiceNo}</td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-gray-500">{s.date}</td>
                          <td className="px-3 py-2.5">{s.channel}</td>
                          <td className="px-3 py-2.5">{s.customerName}</td>
                          <td className="px-3 py-2.5">{s.paymentMethod} ({s.paymentStatus})</td>
                          <td className="px-3 py-2.5 text-right">{formatINR(s.taxableValue)}</td>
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

          {tab === "purchases" && (
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 text-left text-xs tabular-nums">
                  <thead className="bg-gray-50 text-[11px] font-semibold uppercase text-gray-600">
                    <tr>
                      <th className="px-3 py-3">Bill No</th>
                      <th className="px-3 py-3">Date</th>
                      <th className="px-3 py-3">Supplier</th>
                      <th className="px-3 py-3">GSTIN</th>
                      <th className="px-3 py-3 text-right">Taxable</th>
                      <th className="px-3 py-3 text-right">CGST</th>
                      <th className="px-3 py-3 text-right">SGST</th>
                      <th className="px-3 py-3 text-right">ITC</th>
                      <th className="px-3 py-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {!report.purchaseRegister.length ? (
                      <tr><td colSpan={9} className="px-4 py-8 text-center text-gray-500">No purchase bills in this period.</td></tr>
                    ) : (
                      report.purchaseRegister.map((p, idx) => (
                        <tr key={`${p.billNo}-${idx}`}>
                          <td className="px-3 py-2.5 font-mono font-semibold text-gray-900">{p.billNo}</td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-gray-500">{p.billDate}</td>
                          <td className="px-3 py-2.5">{p.supplierName}</td>
                          <td className="px-3 py-2.5 font-mono text-[11px] text-gray-600">{p.supplierGstin || "—"}</td>
                          <td className="px-3 py-2.5 text-right">{formatINR(p.taxableValue)}</td>
                          <td className="px-3 py-2.5 text-right">{formatINR(p.cgst)}</td>
                          <td className="px-3 py-2.5 text-right">{formatINR(p.sgst)}</td>
                          <td className="px-3 py-2.5 text-right font-semibold text-emerald-700">{formatINR(p.totalGst)}</td>
                          <td className="px-3 py-2.5 text-right font-bold">{formatINR(p.billTotal)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "docs" && (
            <div className="rounded-xl border border-gray-200 bg-white p-5">
              <h2 className="mb-3 text-sm font-bold text-gray-900">GSTR-1 Table 13 — Document Issued Summary</h2>
              <table className="w-full text-xs tabular-nums">
                <thead className="bg-gray-50 text-left text-[11px] font-semibold uppercase text-gray-600">
                  <tr>
                    <th className="px-4 py-2.5">Nature of Document</th>
                    <th className="px-4 py-2.5">Sr. No. From</th>
                    <th className="px-4 py-2.5">Sr. No. To</th>
                    <th className="px-4 py-2.5 text-right">Total</th>
                    <th className="px-4 py-2.5 text-right">Cancelled</th>
                    <th className="px-4 py-2.5 text-right">Net Issued</th>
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
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </AdminShell>
  );
}
