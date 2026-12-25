"use client";
import { formatINR } from "../../../lib/validate";

/**
 * Print-only A4 CA & Income Tax Compliance Report Pack.
 * Hidden on screen (`hidden print:block`); visible when printing PDF via window.print().
 */
export default function CaPrintReport({ report, mode = "all" }) {
  if (!report) return null;
  const g = report.gstr3b;
  const it = report.incomeTax;
  const show3b = mode === "all" || mode === "gstr3b";
  const show1 = mode === "all" || mode === "gstr1";
  const showIt = mode === "all" || mode === "incometax";

  const titleByMode = {
    all: "Complete CA Compliance Pack (GSTR-3B · GSTR-1 · Income Tax)",
    gstr3b: "GSTR-3B Summary & ITC Reconciliation",
    gstr1: "GSTR-1 Return Pack (B2CS · Table 12 HSN · Table 13 Docs)",
    incometax: "Income Tax Compliance Summary (Sec 44AB · 44AD · 40A(3) · 269ST · Stock)",
  };

  return (
    <div className="hidden print:block print-exact text-gray-900 text-[10px] leading-snug space-y-5">
      {/* Header Banner */}
      <div className="border-b-2 border-[#044738] pb-3 flex items-start justify-between gap-4">
        <div>
          <div className="text-[9px] font-bold uppercase tracking-wider text-[#044738]">
            Chartered Accountant &amp; Statutory Compliance Statement
          </div>
          <h1 className="text-lg font-extrabold text-gray-900 mt-0.5">{report.meta.storeName}</h1>
          {report.meta.legalName ? (
            <div className="text-[10px] text-gray-700">{report.meta.legalName}</div>
          ) : null}
          <div className="text-[9.5px] text-gray-700 mt-0.5">
            Proprietor: <strong>{report.meta.proprietor || "—"}</strong>
            {report.meta.address ? ` · ${report.meta.address}` : ""}
          </div>
          <div className="text-[9px] text-gray-600 mt-0.5">
            GSTIN: <strong className="font-mono">{report.meta.gstin || "NOT SET"}</strong> ·{" "}
            PAN: <strong className="font-mono">{report.meta.pan || "NOT SET"}</strong>
            {report.meta.drugLicense20 ? ` · DL-20: ${report.meta.drugLicense20}` : ""}
            {report.meta.drugLicense21 ? ` · DL-21: ${report.meta.drugLicense21}` : ""}
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="inline-block rounded bg-[#044738] px-2.5 py-1 text-[9px] font-bold text-white">
            {report.meta.fyLabel} / {report.meta.ayLabel}
          </div>
          <div className="mt-1 font-bold text-gray-900">{titleByMode[mode] || titleByMode.all}</div>
          <div className="text-[9px] text-gray-600">
            Period: {report.meta.from || "Start"} to {report.meta.to || "Present"} · FP:{" "}
            <span className="font-mono font-semibold">{report.meta.filingPeriod}</span>
          </div>
          <div className="text-[8.5px] text-gray-500">
            Generated: {new Date(report.meta.generatedAt).toLocaleString("en-IN")}
          </div>
        </div>
      </div>

      {/* GSTR-3B Section */}
      {show3b && (
        <section className="space-y-3 print-avoid-break">
          <h2 className="bg-[#ecfdf3] border-l-4 border-[#044738] px-2.5 py-1 text-[11px] font-bold text-[#044738]">
            1. GSTR-3B Complete Statement (Tables 3.1, 3.2, 4, 5 &amp; 6.1)
          </h2>

          <table className="w-full border-collapse border border-gray-300 text-[9.5px] tabular-nums">
            <thead>
              <tr className="bg-[#044738] text-white text-left">
                <th className="border border-gray-300 px-2 py-1.5">Table / Particulars</th>
                <th className="border border-gray-300 px-2 py-1.5 text-right">Taxable Value</th>
                <th className="border border-gray-300 px-2 py-1.5 text-right">IGST</th>
                <th className="border border-gray-300 px-2 py-1.5 text-right">CGST</th>
                <th className="border border-gray-300 px-2 py-1.5 text-right">SGST</th>
                <th className="border border-gray-300 px-2 py-1.5 text-right">Total Tax</th>
              </tr>
            </thead>
            <tbody>
              {[
                { row: g.table31a, tax: g.table31a.cgst + g.table31a.sgst },
                { row: g.table31b, tax: 0 },
                { row: g.table31c, tax: 0 },
                { row: g.table31d, tax: 0 },
                { row: g.table31e, tax: 0 },
              ].map(({ row, tax }) => (
                <tr key={row.label}>
                  <td className="border border-gray-300 px-2 py-1">{row.label}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right">{formatINR(row.taxable)}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right">{formatINR(row.igst)}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right">{formatINR(row.cgst)}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right">{formatINR(row.sgst)}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right font-semibold">{formatINR(tax)}</td>
                </tr>
              ))}
              <tr className="bg-emerald-50">
                <td className="border border-gray-300 px-2 py-1 font-semibold">{g.table4A.label}</td>
                <td className="border border-gray-300 px-2 py-1 text-right">{formatINR(report.inputItc.taxableValue)}</td>
                <td className="border border-gray-300 px-2 py-1 text-right">{formatINR(g.table4A.igst)}</td>
                <td className="border border-gray-300 px-2 py-1 text-right">{formatINR(g.table4A.cgst)}</td>
                <td className="border border-gray-300 px-2 py-1 text-right">{formatINR(g.table4A.sgst)}</td>
                <td className="border border-gray-300 px-2 py-1 text-right font-semibold text-emerald-800">
                  {formatINR(g.table4A.cgst + g.table4A.sgst)}
                </td>
              </tr>
              <tr>
                <td className="border border-gray-300 px-2 py-1 pl-4 text-gray-600">
                  ↳ Verified Supplier GSTIN ITC: {formatINR(report.inputItc.verifiedItc)} · At Risk (Missing/Invalid GSTIN):{" "}
                  {formatINR(report.inputItc.unverifiedItc)}
                </td>
                <td colSpan={5} className="border border-gray-300 px-2 py-1 text-[8.5px] text-gray-600">
                  {report.inputItc.missingSupplierGstinBills} purchase bill(s) need supplier GSTIN check against GSTR-2B
                </td>
              </tr>
              <tr>
                <td className="border border-gray-300 px-2 py-1">{g.table4B.label}</td>
                <td className="border border-gray-300 px-2 py-1 text-right">—</td>
                <td className="border border-gray-300 px-2 py-1 text-right">₹0.00</td>
                <td className="border border-gray-300 px-2 py-1 text-right">₹0.00</td>
                <td className="border border-gray-300 px-2 py-1 text-right">₹0.00</td>
                <td className="border border-gray-300 px-2 py-1 text-right">₹0.00</td>
              </tr>
              <tr>
                <td className="border border-gray-300 px-2 py-1">{g.table5.label} (Intra-state)</td>
                <td className="border border-gray-300 px-2 py-1 text-right">{formatINR(g.table5.intraState)}</td>
                <td colSpan={4} className="border border-gray-300 px-2 py-1 text-right text-gray-500">Exempt Inward</td>
              </tr>
              <tr className="bg-gray-100 font-bold">
                <td className="border border-gray-300 px-2 py-1.5">{g.table61.label}</td>
                <td className="border border-gray-300 px-2 py-1.5 text-right">—</td>
                <td className="border border-gray-300 px-2 py-1.5 text-right">₹0.00</td>
                <td className="border border-gray-300 px-2 py-1.5 text-right">{formatINR(g.table61.cgst)}</td>
                <td className="border border-gray-300 px-2 py-1.5 text-right">{formatINR(g.table61.sgst)}</td>
                <td className="border border-gray-300 px-2 py-1.5 text-right">{formatINR(g.table61.total)}</td>
              </tr>
            </tbody>
          </table>

          <div className="grid grid-cols-2 gap-3 text-[9px]">
            <div className="border border-gray-300 rounded p-2">
              <div className="font-bold text-gray-800 mb-1">Channel Split</div>
              <div>Counter (POS): <strong>{formatINR(report.channels.pos.total)}</strong> ({report.channels.pos.count} bills)</div>
              <div>Online Orders: <strong>{formatINR(report.channels.online.total)}</strong> ({report.channels.online.count} orders)</div>
              <div>Gross Sales (incl. Delivery): <strong>{formatINR(report.outputGst.grossSales)}</strong></div>
            </div>
            <div className="border border-gray-300 rounded p-2">
              <div className="font-bold text-gray-800 mb-1">Payment Mode Reconciliation</div>
              <div className="grid grid-cols-2 gap-x-2">
                <span>Cash: <strong>{formatINR(report.payments.Cash || 0)}</strong></span>
                <span>UPI: <strong>{formatINR(report.payments.UPI || 0)}</strong></span>
                <span>Card: <strong>{formatINR(report.payments.Card || 0)}</strong></span>
                <span>COD: <strong>{formatINR(report.payments.COD || 0)}</strong></span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* GSTR-1 Section */}
      {show1 && (
        <section className={`space-y-3 ${mode === "all" ? "print-break-before" : ""}`}>
          <h2 className="bg-[#ecfdf3] border-l-4 border-[#044738] px-2.5 py-1 text-[11px] font-bold text-[#044738]">
            2. GSTR-1 Summary (Table 7 B2CS · Table 12B HSN · Table 13 Documents)
          </h2>

          <div className="print-avoid-break">
            <div className="font-bold text-[9.5px] mb-1">Table 7 — B2C (Others) Rate-Wise Summary (Place of Supply: {report.meta.stateCode})</div>
            <table className="w-full border-collapse border border-gray-300 text-[9px] tabular-nums">
              <thead>
                <tr className="bg-gray-100 text-left">
                  <th className="border border-gray-300 px-2 py-1">Rate</th>
                  <th className="border border-gray-300 px-2 py-1 text-right">Taxable Value</th>
                  <th className="border border-gray-300 px-2 py-1 text-right">CGST</th>
                  <th className="border border-gray-300 px-2 py-1 text-right">SGST</th>
                  <th className="border border-gray-300 px-2 py-1 text-right">Total Tax</th>
                  <th className="border border-gray-300 px-2 py-1 text-right">Gross Value</th>
                </tr>
              </thead>
              <tbody>
                {report.b2csSummary.map((r) => (
                  <tr key={r.rate}>
                    <td className="border border-gray-300 px-2 py-1 font-bold">{r.rate}%</td>
                    <td className="border border-gray-300 px-2 py-1 text-right">{formatINR(r.taxableValue)}</td>
                    <td className="border border-gray-300 px-2 py-1 text-right">{formatINR(r.cgst)}</td>
                    <td className="border border-gray-300 px-2 py-1 text-right">{formatINR(r.sgst)}</td>
                    <td className="border border-gray-300 px-2 py-1 text-right">{formatINR(r.totalTax)}</td>
                    <td className="border border-gray-300 px-2 py-1 text-right font-semibold">{formatINR(r.grossValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="print-avoid-break">
            <div className="font-bold text-[9.5px] mb-1">
              Table 12B — HSN-Wise Summary (B2C) · Table 12A (B2B): 0 invoices
            </div>
            <table className="w-full border-collapse border border-gray-300 text-[9px] tabular-nums">
              <thead>
                <tr className="bg-gray-100 text-left">
                  <th className="border border-gray-300 px-2 py-1">HSN</th>
                  <th className="border border-gray-300 px-2 py-1">Description</th>
                  <th className="border border-gray-300 px-2 py-1 text-right">Qty</th>
                  <th className="border border-gray-300 px-2 py-1 text-right">Rate</th>
                  <th className="border border-gray-300 px-2 py-1 text-right">Taxable</th>
                  <th className="border border-gray-300 px-2 py-1 text-right">CGST</th>
                  <th className="border border-gray-300 px-2 py-1 text-right">SGST</th>
                  <th className="border border-gray-300 px-2 py-1 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {report.hsnB2cSummary.map((h) => (
                  <tr key={`${h.hsn}-${h.rate}`}>
                    <td className="border border-gray-300 px-2 py-1 font-mono font-bold">{h.hsn}</td>
                    <td className="border border-gray-300 px-2 py-1">{h.description}</td>
                    <td className="border border-gray-300 px-2 py-1 text-right">{h.qty}</td>
                    <td className="border border-gray-300 px-2 py-1 text-right">{h.rate}%</td>
                    <td className="border border-gray-300 px-2 py-1 text-right">{formatINR(h.taxableValue)}</td>
                    <td className="border border-gray-300 px-2 py-1 text-right">{formatINR(h.cgst)}</td>
                    <td className="border border-gray-300 px-2 py-1 text-right">{formatINR(h.sgst)}</td>
                    <td className="border border-gray-300 px-2 py-1 text-right font-semibold">{formatINR(h.totalValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="print-avoid-break">
            <div className="font-bold text-[9.5px] mb-1">Table 13 — Documents Issued Summary</div>
            <table className="w-full border-collapse border border-gray-300 text-[9px] tabular-nums">
              <thead>
                <tr className="bg-gray-100 text-left">
                  <th className="border border-gray-300 px-2 py-1">Nature</th>
                  <th className="border border-gray-300 px-2 py-1">From Serial</th>
                  <th className="border border-gray-300 px-2 py-1">To Serial</th>
                  <th className="border border-gray-300 px-2 py-1 text-right">Total</th>
                  <th className="border border-gray-300 px-2 py-1 text-right">Cancelled</th>
                  <th className="border border-gray-300 px-2 py-1 text-right">Net Issued</th>
                  <th className="border border-gray-300 px-2 py-1 text-right">Edited/Returned</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-gray-300 px-2 py-1">{report.docSummary.nature}</td>
                  <td className="border border-gray-300 px-2 py-1 font-mono">{report.docSummary.fromSerial}</td>
                  <td className="border border-gray-300 px-2 py-1 font-mono">{report.docSummary.toSerial}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right">{report.docSummary.totalNumber}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right">{report.docSummary.cancelled}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right font-bold">{report.docSummary.netIssued}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right">{report.docSummary.editedOrReturned}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Income Tax Section */}
      {showIt && (
        <section className={`space-y-3 ${mode === "all" ? "print-break-before" : ""}`}>
          <h2 className="bg-[#ecfdf3] border-l-4 border-[#044738] px-2.5 py-1 text-[11px] font-bold text-[#044738]">
            3. Income Tax Act Compliance Summary ({it.fyLabel} / {it.ayLabel})
          </h2>

          <div className="grid grid-cols-2 gap-3 print-avoid-break">
            <div className="border border-gray-300 rounded p-2.5">
              <div className="font-bold text-[#044738] mb-1">Section 44AB — Tax Audit Tracker</div>
              <div className="space-y-0.5 tabular-nums">
                <div>Period Turnover (ex-GST): <strong>{formatINR(it.section44AB.periodTurnoverExGst)}</strong></div>
                <div>Annualized Turnover: <strong>{formatINR(it.section44AB.annualizedTurnover)}</strong></div>
                <div>Cash Receipts: <strong>{it.section44AB.cashReceiptPct}%</strong> ({formatINR(it.section44AB.cashReceipts)})</div>
                <div>Cash Supplier Payments: <strong>{it.section44AB.cashPaymentPct}%</strong> ({formatINR(it.section44AB.cashPayments)})</div>
                <div>Applicable Limit: <strong>{it.section44AB.qualifiesFor10Cr ? "₹10 Crore (≤5% cash)" : "₹1 Crore (>5% cash)"}</strong></div>
                <div>Status: <strong>{it.section44AB.status.replace(/_/g, " ")}</strong></div>
              </div>
            </div>

            <div className="border border-gray-300 rounded p-2.5">
              <div className="font-bold text-[#044738] mb-1">Section 44AD — Presumptive Tax Estimate</div>
              <div className="space-y-0.5 tabular-nums">
                <div>Eligibility Limit: <strong>{it.section44AD.maxLimit === 30000000 ? "₹3 Crore" : "₹2 Crore"}</strong> ({it.section44AD.eligible ? "Eligible" : "Ineligible"})</div>
                <div>Digital Receipts × 6%: <strong>{formatINR(it.section44AD.digitalProfit6Pct)}</strong></div>
                <div>Cash Receipts × 8%: <strong>{formatINR(it.section44AD.cashProfit8Pct)}</strong></div>
                <div>Unsettled COD (excluded): <strong>{formatINR(it.section44AB.unsettledCod)}</strong></div>
                <div className="pt-0.5 border-t border-gray-200 font-bold">
                  Min. Presumptive Profit: {formatINR(it.section44AD.minPresumptiveProfit)} ({it.section44AD.effectiveMarginPct}%)
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 print-avoid-break">
            <div className="border border-gray-300 rounded p-2.5">
              <div className="font-bold text-gray-900 mb-1">Trading Account &amp; Closing Stock (ICDS II)</div>
              <div className="space-y-0.5 tabular-nums">
                <div>Sales (ex-GST): <strong>{formatINR(it.tradingAccount.salesExGst)}</strong></div>
                <div>Purchases (ex-GST): <strong>{formatINR(it.tradingAccount.purchasesExGst)}</strong></div>
                <div>Closing Stock at Cost (incl. loose units): <strong>{formatINR(it.tradingAccount.closingStockAtCost)}</strong></div>
                <div>Closing Stock at MRP (memo): <strong>{formatINR(it.tradingAccount.closingStockAtMrp)}</strong></div>
                <div className="pt-0.5 border-t border-gray-200 font-bold">
                  Est. Gross Profit*: {formatINR(it.tradingAccount.estimatedGrossProfit)} ({it.tradingAccount.estimatedGpPercent}%)
                </div>
                <div className="text-[8px] text-gray-500">
                  *Opening Stock assumed ₹0. {it.tradingAccount.costActualCount} SKUs actual cost/PTR, {it.tradingAccount.costFallbackCount} SKUs est. 78% MRP ex-GST.
                </div>
              </div>
            </div>

            <div className="border border-gray-300 rounded p-2.5">
              <div className="font-bold text-gray-900 mb-1">Cash Violations &amp; Outstanding Balances</div>
              <div className="space-y-0.5 tabular-nums">
                <div>Sec 40A(3) Alerts (&gt; ₹10,000 cash/day): <strong className={it.section40A3.count ? "text-red-700" : "text-emerald-700"}>{it.section40A3.count}</strong> ({formatINR(it.section40A3.totalRisk)} risk)</div>
                <div>Sec 269ST Alerts (≥ ₹2,00,000 cash): <strong className={it.section269ST.count ? "text-red-700" : "text-emerald-700"}>{it.section269ST.count}</strong> ({formatINR(it.section269ST.totalPenaltyRisk)} penalty risk)</div>
                <div>Sundry Creditors (Unpaid Bills): <strong>{formatINR(it.totalCreditors)}</strong> ({it.creditors.length} suppliers)</div>
                <div>Sundry Debtors (Unpaid COD): <strong>{formatINR(it.totalDebtors)}</strong> ({it.debtors.length} orders)</div>
              </div>
            </div>
          </div>

          {(it.section40A3.alerts.length > 0 || it.section269ST.alerts.length > 0) && (
            <div className="print-avoid-break">
              <div className="font-bold text-red-800 mb-1">Flagged Cash Transactions (Review Before Filing)</div>
              <table className="w-full border-collapse border border-red-200 text-[8.5px] tabular-nums">
                <thead>
                  <tr className="bg-red-50 text-left">
                    <th className="border border-red-200 px-2 py-1">Section</th>
                    <th className="border border-red-200 px-2 py-1">Date</th>
                    <th className="border border-red-200 px-2 py-1">Party</th>
                    <th className="border border-red-200 px-2 py-1">Bill / Inv Refs</th>
                    <th className="border border-red-200 px-2 py-1 text-right">Cash Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {it.section40A3.alerts.map((a, i) => (
                    <tr key={`40a3-${i}`}>
                      <td className="border border-red-200 px-2 py-1 font-bold">40A(3)</td>
                      <td className="border border-red-200 px-2 py-1">{a.date}</td>
                      <td className="border border-red-200 px-2 py-1">{a.party}</td>
                      <td className="border border-red-200 px-2 py-1 font-mono">{a.refs}</td>
                      <td className="border border-red-200 px-2 py-1 text-right font-bold">{formatINR(a.amount)}</td>
                    </tr>
                  ))}
                  {it.section269ST.alerts.map((a, i) => (
                    <tr key={`269st-${i}`}>
                      <td className="border border-red-200 px-2 py-1 font-bold">269ST</td>
                      <td className="border border-red-200 px-2 py-1">{a.date}</td>
                      <td className="border border-red-200 px-2 py-1">{a.party}</td>
                      <td className="border border-red-200 px-2 py-1 font-mono">{a.refs}</td>
                      <td className="border border-red-200 px-2 py-1 text-right font-bold">{formatINR(a.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Signature / Certification Footer */}
      <div className="mt-8 pt-4 border-t border-gray-400 grid grid-cols-2 gap-8 text-[9px] print-avoid-break">
        <div>
          <div className="font-bold text-gray-800">For {report.meta.storeName}</div>
          <div className="h-10" />
          <div className="border-t border-gray-400 pt-1 text-gray-600">
            Authorised Signatory / Proprietor ({report.meta.proprietor})
          </div>
        </div>
        <div>
          <div className="font-bold text-gray-800">Verified By Chartered Accountant</div>
          <div className="h-10" />
          <div className="border-t border-gray-400 pt-1 text-gray-600">
            CA Name, Membership No., UDIN, Seal &amp; Date
          </div>
        </div>
      </div>

      <p className="text-[8px] text-gray-500 text-center">
        Disclaimer: System-generated compliance summary prepared from ERP records. Verify Input Tax Credit against GSTR-2B, enter prior-year Opening Stock and indirect expenses, and consult your Chartered Accountant before filing statutory returns.
      </p>
    </div>
  );
}
