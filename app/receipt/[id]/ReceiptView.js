"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer, FileText, Receipt, Plus } from "lucide-react";
import { amountInWordsINR, formatDateIN, formatINR } from "../../../lib/validate";

const STORE_KEY = "muniya_receipt_format";

export default function ReceiptView({ order, settings, adminOk, initialFormat, autoPrint }) {
  const [format, setFormat] = useState(
    initialFormat === "thermal" || initialFormat === "a4"
      ? initialFormat
      : order.source === "POS"
        ? "thermal"
        : "a4"
  );

  useEffect(() => {
    if (!initialFormat) {
      try {
        const saved = localStorage.getItem(STORE_KEY);
        if (saved === "thermal" || saved === "a4") setFormat(saved);
      } catch {
        // ignore storage errors
      }
    }
  }, [initialFormat]);

  useEffect(() => {
    if (autoPrint) {
      const t = setTimeout(() => window.print(), 350);
      return () => clearTimeout(t);
    }
  }, [autoPrint]);

  function switchFormat(next) {
    setFormat(next);
    try {
      localStorage.setItem(STORE_KEY, next);
    } catch {
      // ignore
    }
  }

  const items = Array.isArray(order.items) ? order.items : [];
  const pharmacist = order.rxVerifiedBy || settings.pharmacists?.[0]?.name || "Registered Pharmacist";
  const regNo = settings.pharmacists?.[0]?.regNo || "";
  const mrpTotal = items.reduce((s, i) => s + Number(i.mrp ?? i.price) * Number(i.qty || 0), 0);
  const subtotal = Number(order.subtotal ?? order.total ?? 0);
  const discount = Number(order.discount ?? 0);
  const deliveryFee = Number(order.deliveryFee ?? 0);
  const total = Number(order.total ?? 0);
  const gstTotal = Number(order.gstAmount ?? 0);
  const halfGst = gstTotal / 2;
  const savings = Math.max(0, Math.round((mrpTotal - (subtotal - discount)) * 100) / 100);
  const payMethod = order.paymentMethod || "COD";
  const payStatus = order.paymentStatus || (order.source === "POS" ? "Paid" : "Pending");
  const cashReceived = Number(order.cashReceived ?? 0);
  const changeReturned = Number(order.changeReturned ?? 0);
  const totalQty = items.reduce((s, i) => s + Number(i.qty || 0), 0);

  return (
    <main className="receipt-shell mx-auto max-w-4xl space-y-5 px-4 py-6">
      {/* Toolbar (hidden when printing) */}
      <div className="noprint flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={adminOk ? "/admin/orders" : "/account"}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-800 hover:bg-gray-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {adminOk ? "Orders" : "My Orders"}
          </Link>
          {adminOk && (
            <Link
              href="/admin/counter-sale"
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-800 hover:bg-gray-50"
            >
              <Plus className="h-3.5 w-3.5" /> New Counter Sale
            </Link>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-gray-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => switchFormat("a4")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
                format === "a4" ? "bg-white text-forest shadow-sm" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <FileText className="h-3.5 w-3.5" /> A4 / A5 Invoice
            </button>
            <button
              type="button"
              onClick={() => switchFormat("thermal")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
                format === "thermal" ? "bg-white text-forest shadow-sm" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <Receipt className="h-3.5 w-3.5" /> 80mm Thermal
            </button>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg bg-forest px-4 py-2 text-xs font-semibold text-white hover:bg-forest-light"
          >
            <Printer className="h-4 w-4" /> Print / Save PDF
          </button>
        </div>
      </div>

      {/* 80mm Thermal POS Slip */}
      {format === "thermal" ? (
        <article className="print-thermal mx-auto w-full max-w-[310px] rounded-xl border border-gray-300 bg-white p-4 font-mono text-[11px] leading-snug text-black shadow-sm">
          <header className="border-b border-dashed border-black/50 pb-2 text-center">
            <h1 className="text-sm font-bold uppercase tracking-wide">{settings.storeName}</h1>
            <p className="text-[10px]">{settings.address}</p>
            <p className="text-[10px]">{settings.cityStatePin}</p>
            <p className="text-[10px]">Ph: {settings.phone}</p>
            <p className="mt-1 text-[9px]">
              DL 20: {settings.drugLicense20}
              <br />
              DL 21: {settings.drugLicense21}
              <br />
              GSTIN: {settings.gstin}
            </p>
          </header>

          <section className="space-y-0.5 border-b border-dashed border-black/50 py-2 text-[10px]">
            <div className="text-center font-bold uppercase">
              {order.source === "POS" ? "Cash Memo / Retail Invoice" : "Tax Invoice / Cash Memo"}
            </div>
            <div className="flex justify-between">
              <span>Bill No:</span>
              <span className="font-bold">{order.invoiceNo || order._id.slice(-8)}</span>
            </div>
            <div className="flex justify-between">
              <span>Date:</span>
              <span>{formatDateIN(order.createdAt, true)}</span>
            </div>
            <div className="flex justify-between">
              <span>Channel:</span>
              <span>{order.source === "POS" ? "Counter (POS)" : "Online"}</span>
            </div>
            <div className="flex justify-between">
              <span>Patient:</span>
              <span className="max-w-[170px] truncate font-semibold">{order.name}</span>
            </div>
            {order.phone && (
              <div className="flex justify-between">
                <span>Mobile:</span>
                <span>{order.phone}</span>
              </div>
            )}
            {order.prescriberName && (
              <div className="flex justify-between">
                <span>Doctor:</span>
                <span className="max-w-[170px] truncate">{order.prescriberName}</span>
              </div>
            )}
          </section>

          <table className="w-full border-b border-dashed border-black/50 py-2 text-[10px]">
            <thead>
              <tr className="border-b border-dashed border-black/40 text-left">
                <th className="py-1 font-bold">Item / Batch</th>
                <th className="py-1 text-center font-bold">Qty</th>
                <th className="py-1 text-right font-bold">Rate</th>
                <th className="py-1 text-right font-bold">Amt</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i, idx) => (
                <tr key={`${i.pid}-${idx}`} className="align-top">
                  <td className="py-1 pr-1">
                    <div className="font-semibold">
                      {i.name}
                      {i.schedule && i.schedule !== "OTC" ? ` [${i.schedule}]` : ""}
                    </div>
                    <div className="text-[9px] text-gray-700">
                      B:{i.batchNo || "-"} E:{i.expiryDate || "-"} · {i.gstRate ?? 12}% GST
                    </div>
                  </td>
                  <td className="py-1 text-center tabular-nums">{i.qty}</td>
                  <td className="py-1 text-right tabular-nums">{Number(i.price).toFixed(2)}</td>
                  <td className="py-1 text-right font-semibold tabular-nums">
                    {(Number(i.price) * Number(i.qty)).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <section className="space-y-0.5 border-b border-dashed border-black/50 py-2 text-[10px] tabular-nums">
            <div className="flex justify-between">
              <span>Items ({totalQty} units)</span>
              <span>{formatINR(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between">
                <span>Discount</span>
                <span>-{formatINR(discount)}</span>
              </div>
            )}
            {deliveryFee > 0 && (
              <div className="flex justify-between">
                <span>Delivery</span>
                <span>{formatINR(deliveryFee)}</span>
              </div>
            )}
            <div className="flex justify-between text-[9px] text-gray-700">
              <span>Incl. GST (CGST+SGST)</span>
              <span>{formatINR(gstTotal)}</span>
            </div>
            <div className="flex justify-between border-t border-black pt-1 text-sm font-bold">
              <span>NET TOTAL</span>
              <span>{formatINR(total)}</span>
            </div>
            {savings > 0 && (
              <div className="pt-0.5 text-center text-[10px] font-semibold">
                *** You Saved {formatINR(savings)} on MRP ***
              </div>
            )}
          </section>

          <section className="space-y-0.5 border-b border-dashed border-black/50 py-2 text-[10px] tabular-nums">
            <div className="flex justify-between font-bold">
              <span>Payment ({payMethod}):</span>
              <span>{payStatus}</span>
            </div>
            {order.paymentRef && (
              <div className="flex justify-between">
                <span>Ref / UTR:</span>
                <span>{order.paymentRef}</span>
              </div>
            )}
            {payMethod === "Cash" && cashReceived > 0 && (
              <>
                <div className="flex justify-between">
                  <span>Cash Tendered:</span>
                  <span>{formatINR(cashReceived)}</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>Change Returned:</span>
                  <span>{formatINR(changeReturned)}</span>
                </div>
              </>
            )}
          </section>

          <footer className="space-y-1 pt-2 text-center text-[9px]">
            <p className="font-semibold">
              {pharmacist} {regNo ? `(${regNo})` : ""}
            </p>
            <p>Goods once sold are subject to return policy. Consult your doctor before use.</p>
            <p>PvPI ADR Helpline: {settings.pvpiHelpline || "1800-180-3024"}</p>
            <p className="pt-1 text-[10px] font-bold">Thank you! Wishing you good health.</p>
          </footer>
        </article>
      ) : (
        /* A4 / A5 Tax Invoice (Rule 65 Cash Memo) */
        <article className="print-sheet rounded-xl border border-gray-300 bg-white p-6 text-xs text-gray-900 shadow-sm sm:p-8">
          {/* Header */}
          <header className="flex flex-col gap-4 border-b-2 border-gray-900 pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <img
                src="/logo.jpg"
                alt={settings.storeName}
                className="h-14 w-14 rounded-lg border border-gray-300 object-cover"
              />
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-gray-900">
                  {settings.storeName}
                </h1>
                <p className="text-xs font-medium text-gray-700">{settings.legalName}</p>
                <p className="text-xs text-gray-600">
                  {settings.address}, {settings.cityStatePin}
                </p>
                <p className="text-xs text-gray-600">
                  Ph: {settings.phone} · Email: {settings.email}
                </p>
              </div>
            </div>

            <div className="space-y-0.5 text-left text-xs sm:text-right">
              <div className="inline-block rounded border border-gray-900 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide">
                Tax Invoice / Rule 65 Cash Memo
              </div>
              <div className="pt-1">
                <strong>Invoice No:</strong> <span className="font-mono font-bold">{order.invoiceNo || order._id}</span>
              </div>
              <div>
                <strong>Date:</strong> {formatDateIN(order.createdAt, true)}
              </div>
              <div>
                <strong>DL Form 20:</strong> {settings.drugLicense20}
              </div>
              <div>
                <strong>DL Form 21:</strong> {settings.drugLicense21}
              </div>
              <div>
                <strong>GSTIN:</strong> <span className="font-mono">{settings.gstin}</span>
              </div>
            </div>
          </header>

          {/* Patient & Payment Meta */}
          <section className="grid gap-4 border-b border-gray-300 py-3.5 text-xs sm:grid-cols-2">
            <div className="space-y-0.5">
              <div className="text-[11px] font-bold uppercase tracking-wide text-gray-600">
                Patient / Buyer Details
              </div>
              <div className="text-sm font-bold text-gray-900">{order.name}</div>
              <div>
                {order.phone ? `Phone: ${order.phone}` : "Walk-in / No phone"}
                {order.email && order.email !== "walk-in@counter.local" ? ` · ${order.email}` : ""}
              </div>
              <div className="text-gray-600">{order.address}</div>
            </div>

            <div className="space-y-0.5 sm:text-right">
              <div className="text-[11px] font-bold uppercase tracking-wide text-gray-600">
                Channel, Payment &amp; Prescriber
              </div>
              <div>
                <strong>Channel:</strong> {order.source === "POS" ? "Counter Sale (POS)" : "Online Order"} ·{" "}
                <strong>Status:</strong> {order.status}
              </div>
              <div>
                <strong>Payment:</strong> {payMethod} (<strong>{payStatus}</strong>)
                {order.paymentRef ? ` · Ref: ${order.paymentRef}` : ""}
              </div>
              {payMethod === "Cash" && cashReceived > 0 && (
                <div className="tabular-nums text-gray-700">
                  Cash Received: {formatINR(cashReceived)} · Change Returned: {formatINR(changeReturned)}
                </div>
              )}
              {order.rxRequired ? (
                <div>
                  <strong>Rx:</strong> {order.rxStatus} ·{" "}
                  <strong>Dr.:</strong> {order.prescriberName || "As per attached Rx"}
                </div>
              ) : (
                <div className="text-gray-500">OTC Sale (No prescription required)</div>
              )}
            </div>
          </section>

          {/* Line Items Table */}
          <div className="overflow-x-auto py-4">
            <table className="min-w-full border-collapse border border-gray-300 text-xs">
              <thead>
                <tr className="bg-gray-100 text-left text-[10px] font-bold uppercase tracking-wide text-gray-800">
                  <th className="border border-gray-300 p-2">#</th>
                  <th className="border border-gray-300 p-2">Medicine / Mfg.</th>
                  <th className="border border-gray-300 p-2">HSN</th>
                  <th className="border border-gray-300 p-2">Batch / Exp</th>
                  <th className="border border-gray-300 p-2 text-center">Qty</th>
                  <th className="border border-gray-300 p-2 text-right">MRP</th>
                  <th className="border border-gray-300 p-2 text-right">Rate</th>
                  <th className="border border-gray-300 p-2 text-right">GST%</th>
                  <th className="border border-gray-300 p-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {items.map((i, idx) => (
                  <tr key={`${i.pid}-${idx}`}>
                    <td className="border border-gray-300 p-2 tabular-nums">{idx + 1}</td>
                    <td className="border border-gray-300 p-2">
                      <div className="font-semibold text-gray-900">
                        {i.name} {i.schedule && i.schedule !== "OTC" ? `(${i.schedule})` : ""}
                      </div>
                      <div className="text-[10px] text-gray-600">
                        {[i.manufacturer, i.packSize].filter(Boolean).join(" · ")}
                      </div>
                    </td>
                    <td className="border border-gray-300 p-2 font-mono">{i.hsn || "3004"}</td>
                    <td className="border border-gray-300 p-2">
                      <div className="font-mono text-[11px]">{i.batchNo || "—"}</div>
                      <div className="text-[10px] text-gray-600">{i.expiryDate || ""}</div>
                    </td>
                    <td className="border border-gray-300 p-2 text-center font-bold tabular-nums">{i.qty}</td>
                    <td className="border border-gray-300 p-2 text-right tabular-nums text-gray-600">
                      ₹{Number(i.mrp ?? i.price).toFixed(2)}
                    </td>
                    <td className="border border-gray-300 p-2 text-right tabular-nums">
                      ₹{Number(i.price).toFixed(2)}
                    </td>
                    <td className="border border-gray-300 p-2 text-right tabular-nums">{i.gstRate ?? 12}%</td>
                    <td className="border border-gray-300 p-2 text-right font-semibold tabular-nums">
                      ₹{(Number(i.price) * Number(i.qty)).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals & Footer */}
          <section className="flex flex-col gap-6 border-t border-gray-300 pt-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-md space-y-1.5 text-[11px] text-gray-700">
              <div className="font-semibold text-gray-900">
                Amount in Words: <span className="font-normal">{amountInWordsINR(total)}</span>
              </div>
              <p>
                <strong>GST Summary (Inclusive in Rates):</strong> CGST {formatINR(halfGst)} · SGST{" "}
                {formatINR(halfGst)} · Total GST {formatINR(gstTotal)}
              </p>
              {savings > 0 && (
                <p className="font-semibold text-gray-900">
                  Total Savings vs MRP: {formatINR(savings)}
                </p>
              )}
              <p className="text-[10px] text-gray-600">
                <strong>Terms:</strong> Goods once sold (especially prescription medicines) cannot be returned
                unless damaged, expired, tampered, or wrongly delivered. Report adverse drug reactions to PvPI
                Helpline <strong>{settings.pvpiHelpline || "1800-180-3024"}</strong>.
              </p>
            </div>

            <div className="w-full space-y-1.5 text-xs tabular-nums sm:w-64">
              <div className="flex justify-between">
                <span className="text-gray-600">Subtotal ({totalQty} units)</span>
                <span>{formatINR(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-600">Discount</span>
                  <span>-{formatINR(discount)}</span>
                </div>
              )}
              {order.source !== "POS" && (
                <div className="flex justify-between">
                  <span className="text-gray-600">Delivery Charge</span>
                  <span>{deliveryFee === 0 ? "FREE" : formatINR(deliveryFee)}</span>
                </div>
              )}
              <div className="flex justify-between border-t-2 border-gray-900 pt-2 text-base font-extrabold text-gray-900">
                <span>Grand Total</span>
                <span>{formatINR(total)}</span>
              </div>
              <div className="pt-8 text-right">
                <div className="border-t border-dashed border-gray-500 pt-1 font-bold text-gray-900">
                  {pharmacist}
                </div>
                <div className="text-[10px] text-gray-600">
                  Registered Pharmacist {regNo ? `(${regNo})` : ""}
                </div>
              </div>
            </div>
          </section>
        </article>
      )}
    </main>
  );
}
