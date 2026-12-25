"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Printer,
  FileText,
  Banknote,
  Smartphone,
  CreditCard,
  RotateCcw,
} from "lucide-react";
import AdminShell from "../../components/admin/AdminShell";
import ScheduleBadge from "../../components/ScheduleBadge";
import { formatINR } from "../../../lib/validate";

const PAY_MODES = [
  { id: "Cash", label: "Cash", icon: Banknote },
  { id: "UPI", label: "UPI", icon: Smartphone },
  { id: "Card", label: "Card", icon: CreditCard },
];

export default function CounterSalePage() {
  const searchRef = useRef(null);
  const [products, setProducts] = useState([]);
  const [posOrders, setPosOrders] = useState([]);
  const [q, setQ] = useState("");
  const [cart, setCart] = useState({});
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [prescriberName, setPrescriberName] = useState("");
  const [prescriberAddress, setPrescriberAddress] = useState("");
  const [discountType, setDiscountType] = useState("amt"); // "amt" | "pct"
  const [discountValue, setDiscountValue] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [paymentRef, setPaymentRef] = useState("");
  const [cashReceived, setCashReceived] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [pRes, oRes] = await Promise.all([
      fetch("/api/admin/products"),
      fetch("/api/admin/orders?source=POS"),
    ]);
    if (pRes.status === 401 || oRes.status === 401) {
      location.href = "/admin/login";
      return;
    }
    const [pData, oData] = await Promise.all([pRes.json(), oRes.json()]);
    if (Array.isArray(pData)) setProducts(pData);
    if (Array.isArray(oData)) setPosOrders(oData);
  }, []);

  useEffect(() => {
    load();
    searchRef.current?.focus();
  }, [load]);

  // Today's Counter (POS) Drawer Reconciliation
  const todayStats = useMemo(() => {
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayBills = posOrders.filter(
      (o) => o.status !== "Cancelled" && new Date(o.createdAt) >= startToday
    );
    const sum = (list) => list.reduce((s, o) => s + Number(o.total || 0), 0);
    return {
      count: todayBills.length,
      total: sum(todayBills),
      cash: sum(todayBills.filter((o) => (o.paymentMethod || "Cash") === "Cash")),
      upi: sum(todayBills.filter((o) => o.paymentMethod === "UPI")),
      card: sum(todayBills.filter((o) => o.paymentMethod === "Card")),
    };
  }, [posOrders]);

  const matches = useMemo(() => {
    const s = q.trim().toLowerCase();
    return products
      .filter((p) => {
        if (p.active === false && !cart[p._id]) return false;
        if (!s) return true;
        return `${p.name} ${p.genericName || ""} ${p.batchNo || ""} ${p.manufacturer || ""} ${p.gtin || ""}`
          .toLowerCase()
          .includes(s);
      })
      .slice(0, 25);
  }, [products, q]);

  const cartItems = useMemo(() => products.filter((p) => cart[p._id] > 0), [products, cart]);

  const billing = useMemo(() => {
    const subtotal = cartItems.reduce((s, p) => s + Number(p.price) * cart[p._id], 0);
    const mrpTotal = cartItems.reduce((s, p) => s + Number(p.mrp ?? p.price) * cart[p._id], 0);
    const rawDisc = Number(discountValue || 0);
    const discount =
      Number.isFinite(rawDisc) && rawDisc > 0
        ? Math.min(
            subtotal,
            Math.round((discountType === "pct" ? (subtotal * rawDisc) / 100 : rawDisc) * 100) / 100
          )
        : 0;
    const total = Math.max(0, Math.round((subtotal - discount) * 100) / 100);
    const ratio = subtotal > 0 ? total / subtotal : 0;
    const gstAmount =
      Math.round(
        cartItems.reduce((s, p) => {
          const line = Number(p.price) * cart[p._id] * ratio;
          const rate = Number(p.gstRate ?? 12);
          return s + (rate > 0 ? line - line / (1 + rate / 100) : 0);
        }, 0) * 100
      ) / 100;
    const savings = Math.max(0, mrpTotal - total);
    const cashVal = Number(cashReceived || 0);
    const change =
      paymentMethod === "Cash" && cashReceived !== "" && Number.isFinite(cashVal)
        ? Math.round((cashVal - total) * 100) / 100
        : 0;
    return { subtotal, mrpTotal, discount, total, gstAmount, savings, change };
  }, [cartItems, cart, discountType, discountValue, cashReceived, paymentMethod]);

  const needsRx = cartItems.some((p) => (p.schedule || "OTC") !== "OTC");

  const setQty = (id, n, max) =>
    setCart((prev) => {
      const val = Math.max(0, Math.min(max, Math.floor(Number(n) || 0)));
      if (val === 0) {
        const next = { ...prev };
        delete next[id];
        return next;
      }
      return { ...prev, [id]: val };
    });

  function handleSearchKeyDown(e) {
    if (e.key === "Enter" && q.trim()) {
      e.preventDefault();
      const first = matches.find((p) => p.stock > 0 && (cart[p._id] || 0) < p.stock);
      if (first) {
        setQty(first._id, (cart[first._id] || 0) + 1, first.stock);
        setQ("");
      }
    }
  }

  function resetBill() {
    setCart({});
    setName("");
    setPhone("");
    setAddress("");
    setPrescriberName("");
    setPrescriberAddress("");
    setDiscountValue("");
    setPaymentRef("");
    setCashReceived("");
    setError("");
    searchRef.current?.focus();
  }

  async function completeSale(e, printFormat = null) {
    e?.preventDefault();
    if (!cartItems.length) return setError("Add at least one medicine to the bill.");
    if (paymentMethod === "Cash" && cashReceived !== "" && Number(cashReceived) < billing.total) {
      return setError("Cash received cannot be less than the total payable amount.");
    }
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const r = await fetch("/api/admin/counter-sale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          address,
          discount: billing.discount,
          paymentMethod,
          paymentRef: paymentMethod === "Cash" ? "" : paymentRef,
          cashReceived:
            paymentMethod === "Cash" && cashReceived !== "" ? Number(cashReceived) : billing.total,
          prescriberName,
          prescriberAddress,
          items: cartItems.map((p) => ({ id: p._id, qty: cart[p._id] })),
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(j.error || "Could not record sale.");
      } else {
        setResult(j);
        resetBill();
        await load();
        if (printFormat) {
          window.open(`/receipt/${j.id}?format=${printFormat}&autoprint=1`, "_blank", "noopener");
        }
      }
    } catch {
      setError("Network error. Please try again.");
    }
    setBusy(false);
  }

  const quickCashValues = useMemo(() => {
    const t = Math.ceil(billing.total);
    if (t <= 0) return [];
    const presets = [100, 200, 500, 1000, 2000].filter((v) => v >= t);
    return [{ label: "Exact", value: billing.total }, ...presets.slice(0, 3).map((v) => ({ label: `₹${v}`, value: v }))];
  }, [billing.total]);

  return (
    <AdminShell
      title="Counter Sale (POS)"
      subtitle="Fast walk-in billing with Cash / UPI / Card tracking, automatic stock deduction, Schedule H1 logging, and Thermal / A4 bill print."
      actions={
        <Link
          href="/admin/orders?source=POS"
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-50"
        >
          <FileText className="h-3.5 w-3.5" /> POS History
        </Link>
      }
    >
      {/* Today's Counter Collection Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-white p-3.5">
          <div className="text-[11px] font-medium text-gray-500">Today&apos;s Counter Total</div>
          <div className="mt-1 text-lg font-bold text-gray-900 tabular-nums">{formatINR(todayStats.total)}</div>
          <div className="text-[11px] text-gray-500">{todayStats.count} bill{todayStats.count !== 1 ? "s" : ""} today</div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
          <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-800">
            <Banknote className="h-3.5 w-3.5" /> Cash in Drawer
          </div>
          <div className="mt-1 text-lg font-bold text-emerald-950 tabular-nums">{formatINR(todayStats.cash)}</div>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5">
          <div className="flex items-center gap-1 text-[11px] font-medium text-indigo-800">
            <Smartphone className="h-3.5 w-3.5" /> UPI Collected
          </div>
          <div className="mt-1 text-lg font-bold text-indigo-950 tabular-nums">{formatINR(todayStats.upi)}</div>
        </div>
        <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-3.5">
          <div className="flex items-center gap-1 text-[11px] font-medium text-sky-800">
            <CreditCard className="h-3.5 w-3.5" /> Card Collected
          </div>
          <div className="mt-1 text-lg font-bold text-sky-950 tabular-nums">{formatINR(todayStats.card)}</div>
        </div>
      </div>

      {result && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-5 w-5 text-emerald-700" />
              Bill Saved · <span className="font-mono">{result.invoiceNo}</span> ·{" "}
              <span className="tabular-nums">{formatINR(result.total)}</span> ({result.paymentMethod})
            </div>
            <div className="pl-7 text-xs text-emerald-800 tabular-nums">
              {result.paymentMethod === "Cash" && result.cashReceived > 0 && (
                <>Cash Received: {formatINR(result.cashReceived)} · Change Returned: <strong>{formatINR(result.changeReturned)}</strong></>
              )}
              {result.paymentRef && <>Ref / UTR: <span className="font-mono">{result.paymentRef}</span></>}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/receipt/${result.id}?format=thermal&autoprint=1`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-3.5 py-2 text-xs font-semibold text-white hover:bg-forest-light"
            >
              <Printer className="h-3.5 w-3.5" /> Print 80mm Slip
            </Link>
            <Link
              href={`/receipt/${result.id}?format=a4`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-100"
            >
              <FileText className="h-3.5 w-3.5" /> A4 Tax Invoice
            </Link>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Medicine Picker */}
        <div className="space-y-3 lg:col-span-7">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              searchRef.current?.focus();
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                ref={searchRef}
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search medicine name, salt, batch, or barcode (Press Enter to quick-add)..."
                className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-forest"
              />
            </div>
            {q && (
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  searchRef.current?.focus();
                }}
                className="shrink-0 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
              >
                Clear
              </button>
            )}
            <button
              type="submit"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-forest px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-forest-light"
            >
              <Search className="h-3.5 w-3.5" /> Search
            </button>
          </form>

          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-100 text-left text-xs">
                <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
                  <tr>
                    <th className="px-3.5 py-2.5">Medicine</th>
                    <th className="px-3.5 py-2.5">Batch / Exp</th>
                    <th className="px-3.5 py-2.5 text-right">Stock</th>
                    <th className="px-3.5 py-2.5 text-right">MRP / Rate</th>
                    <th className="px-3.5 py-2.5 text-right">Add</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {matches.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                        No matching medicines found.
                      </td>
                    </tr>
                  ) : (
                    matches.map((p) => {
                      const inCart = cart[p._id] || 0;
                      return (
                        <tr key={p._id} className={inCart > 0 ? "bg-emerald-50/40" : "hover:bg-gray-50"}>
                          <td className="px-3.5 py-2.5">
                            <div className="font-semibold text-gray-900">{p.name}</div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                              <ScheduleBadge schedule={p.schedule || "OTC"} />
                              <span className="text-[10px] text-gray-500">GST {p.gstRate ?? 12}%</span>
                              {p.packSize && <span className="text-[10px] text-gray-400">· {p.packSize}</span>}
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5 text-gray-600">
                            <div className="font-mono text-[11px]">{p.batchNo || "—"}</div>
                            <div className="text-[10px] text-gray-400">{p.expiryDate || ""}</div>
                          </td>
                          <td className="px-3.5 py-2.5 text-right tabular-nums">
                            <span
                              className={
                                p.stock <= 0
                                  ? "font-semibold text-red-700"
                                  : p.stock < (p.lowStockAt || 10)
                                    ? "font-semibold text-amber-700"
                                    : "font-medium text-gray-800"
                              }
                            >
                              {p.stock}
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5 text-right tabular-nums">
                            <div className="font-bold text-gray-900">₹{Number(p.price).toFixed(2)}</div>
                            {Number(p.mrp) > Number(p.price) && (
                              <div className="text-[10px] text-gray-400 line-through">₹{Number(p.mrp).toFixed(2)}</div>
                            )}
                          </td>
                          <td className="px-3.5 py-2.5 text-right">
                            <button
                              type="button"
                              disabled={p.stock <= 0 || inCart >= p.stock}
                              onClick={() => setQty(p._id, inCart + 1, p.stock)}
                              className="rounded-md bg-forest px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-forest-light disabled:opacity-40"
                            >
                              {inCart > 0 ? `+1 (${inCart})` : "+ Add"}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right: Active Counter Bill */}
        <form
          onSubmit={(e) => completeSale(e, null)}
          className="h-fit space-y-4 rounded-xl border border-gray-200 bg-white p-5 lg:col-span-5"
        >
          <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
            <h2 className="text-base font-bold text-gray-900">
              Active Bill ({cartItems.length} item{cartItems.length !== 1 ? "s" : ""})
            </h2>
            {cartItems.length > 0 && (
              <button
                type="button"
                onClick={resetBill}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-500 hover:text-red-700"
              >
                <RotateCcw className="h-3 w-3" /> Clear
              </button>
            )}
          </div>

          {cartItems.length === 0 ? (
            <p className="py-6 text-center text-xs text-gray-500">
              Select medicines from the left (or search &amp; press Enter) to start billing.
            </p>
          ) : (
            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {cartItems.map((p) => (
                <div
                  key={p._id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-gray-100 bg-gray-50 p-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-gray-900">{p.name}</div>
                    <div className="text-[11px] text-gray-500 tabular-nums">
                      ₹{Number(p.price).toFixed(2)} × {cart[p._id]} ={" "}
                      <strong className="text-gray-800">{formatINR(p.price * cart[p._id])}</strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setQty(p._id, cart[p._id] - 1, p.stock)}
                      className="rounded border border-gray-200 bg-white p-1 hover:bg-gray-100"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={p.stock}
                      value={cart[p._id]}
                      onChange={(e) => setQty(p._id, e.target.value, p.stock)}
                      className="w-11 rounded border border-gray-200 bg-white px-1 py-0.5 text-center font-bold tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => setQty(p._id, cart[p._id] + 1, p.stock)}
                      className="rounded border border-gray-200 bg-white p-1 hover:bg-gray-100"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setQty(p._id, 0, p.stock)}
                      className="rounded p-1 text-red-600 hover:bg-red-50"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Customer / Doctor Info */}
          <div className="grid gap-2 border-t border-gray-100 pt-3 text-xs sm:grid-cols-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Patient / Customer Name"
              className="rounded-lg border border-gray-200 px-3 py-2 text-xs"
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
              placeholder="Mobile (Optional)"
              className="rounded-lg border border-gray-200 px-3 py-2 text-xs"
            />
            {needsRx && (
              <>
                <input
                  value={prescriberName}
                  onChange={(e) => setPrescriberName(e.target.value)}
                  placeholder="Doctor Name (H / H1 Register)"
                  className="rounded-lg border border-amber-200 bg-amber-50/40 px-3 py-2 text-xs"
                />
                <input
                  value={prescriberAddress}
                  onChange={(e) => setPrescriberAddress(e.target.value)}
                  placeholder="Clinic / Hospital Address"
                  className="rounded-lg border border-amber-200 bg-amber-50/40 px-3 py-2 text-xs"
                />
              </>
            )}
          </div>

          {/* Discount */}
          <div className="space-y-2 border-t border-gray-100 pt-3.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="pos-extra-discount" className="text-sm font-bold text-gray-800">
                Extra Discount
              </label>
              {billing.discount > 0 && (
                <span className="rounded-full bg-mint-soft px-2.5 py-0.5 text-xs font-bold text-forest tabular-nums">
                  − {formatINR(billing.discount)} applied
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex rounded-xl border border-gray-200 bg-gray-50 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setDiscountType("amt")}
                  className={`rounded-lg px-3.5 py-2 transition ${
                    discountType === "amt"
                      ? "bg-forest text-white shadow-xs"
                      : "text-gray-600 hover:bg-white hover:text-gray-900"
                  }`}
                >
                  ₹ Amount
                </button>
                <button
                  type="button"
                  onClick={() => setDiscountType("pct")}
                  className={`rounded-lg px-3.5 py-2 transition ${
                    discountType === "pct"
                      ? "bg-forest text-white shadow-xs"
                      : "text-gray-600 hover:bg-white hover:text-gray-900"
                  }`}
                >
                  % Percent
                </button>
              </div>
              <div className="relative flex-1 min-w-[130px]">
                {discountType === "amt" && (
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-gray-500">
                    ₹
                  </span>
                )}
                <input
                  id="pos-extra-discount"
                  type="number"
                  min="0"
                  max={discountType === "pct" ? "100" : undefined}
                  step="0.01"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder="0"
                  className={`w-full rounded-xl border border-gray-200 bg-white py-2 text-base font-bold text-gray-900 tabular-nums focus:border-forest ${
                    discountType === "amt" ? "pl-8 pr-3.5 text-left" : "pl-3.5 pr-9 text-right"
                  }`}
                />
                {discountType === "pct" && (
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-gray-500">
                    %
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Payment Method Selector */}
          <div className="space-y-2.5 border-t border-gray-100 pt-3">
            <div className="grid grid-cols-3 gap-2">
              {PAY_MODES.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPaymentMethod(id)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold transition ${
                    paymentMethod === id
                      ? "border-forest bg-forest text-white"
                      : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {label}
                </button>
              ))}
            </div>

            {paymentMethod === "Cash" && billing.total > 0 && (
              <div className="space-y-2 rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="cash-received" className="font-semibold text-gray-700">
                    Cash Received (₹)
                  </label>
                  <input
                    id="cash-received"
                    type="number"
                    min="0"
                    step="0.01"
                    value={cashReceived}
                    onChange={(e) => setCashReceived(e.target.value)}
                    placeholder={billing.total.toFixed(2)}
                    className="w-28 rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-right font-bold tabular-nums"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {quickCashValues.map((c) => (
                    <button
                      key={c.label}
                      type="button"
                      onClick={() => setCashReceived(String(c.value))}
                      className="rounded-md border border-gray-200 bg-white px-2 py-1 text-[11px] font-semibold text-gray-700 hover:border-forest hover:text-forest tabular-nums"
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
                {cashReceived !== "" && (
                  <div
                    className={`flex items-center justify-between border-t border-gray-200 pt-2 font-bold tabular-nums ${
                      billing.change < 0 ? "text-red-700" : "text-emerald-800"
                    }`}
                  >
                    <span>{billing.change < 0 ? "Short Amount" : "Change to Return"}</span>
                    <span>{formatINR(Math.abs(billing.change))}</span>
                  </div>
                )}
              </div>
            )}

            {paymentMethod !== "Cash" && (
              <input
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                placeholder={`${paymentMethod} UTR / Transaction Ref (Optional)`}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-xs font-mono"
              />
            )}
          </div>

          {/* Bill Summary */}
          <div className="space-y-1.5 border-t border-gray-200 pt-3 text-xs tabular-nums">
            <div className="flex justify-between text-gray-600">
              <span>Items Subtotal</span>
              <span>{formatINR(billing.subtotal)}</span>
            </div>
            {billing.discount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span>-{formatINR(billing.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[11px] text-gray-500">
              <span>GST (included in rates)</span>
              <span>{formatINR(billing.gstAmount)}</span>
            </div>
            {billing.savings > 0 && (
              <div className="flex justify-between text-[11px] font-medium text-emerald-700">
                <span>Customer Saves vs MRP</span>
                <span>{formatINR(billing.savings)}</span>
              </div>
            )}
            <div className="flex items-center justify-between border-t border-gray-200 pt-2 text-lg font-bold text-gray-900">
              <span>Total Payable</span>
              <span>{formatINR(billing.total)}</span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={busy || cartItems.length === 0}
              onClick={(e) => completeSale(e, "thermal")}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-forest py-3 text-xs font-semibold text-white hover:bg-forest-light disabled:opacity-50"
            >
              <Printer className="h-4 w-4" />
              {busy ? "Saving..." : "Save & Print 80mm"}
            </button>
            <button
              type="submit"
              disabled={busy || cartItems.length === 0}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-forest bg-white py-3 text-xs font-semibold text-forest hover:bg-emerald-50 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {busy ? "Saving..." : `Save (${paymentMethod})`}
            </button>
          </div>
        </form>
      </div>
    </AdminShell>
  );
}
