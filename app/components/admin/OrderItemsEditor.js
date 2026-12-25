"use client";
import { useEffect, useMemo, useState } from "react";
import {
  Pencil,
  Plus,
  Minus,
  Trash2,
  Save,
  X,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  Ban,
} from "lucide-react";
import SearchableSelect from "./SearchableSelect";
import { formatINR } from "../../../lib/validate";

export default function OrderItemsEditor({ order, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [products, setProducts] = useState([]);
  const [lines, setLines] = useState([]);
  const [discount, setDiscount] = useState(0);
  const [reason, setReason] = useState("");
  const [addPid, setAddPid] = useState("");
  const [addMode, setAddMode] = useState("PACK");
  const [addQty, setAddQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  useEffect(() => {
    if (!editing || products.length > 0) return;
    fetch("/api/admin/products")
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => Array.isArray(list) && setProducts(list));
  }, [editing, products.length]);

  const productMap = useMemo(() => new Map(products.map((p) => [p._id, p])), [products]);

  const startEdit = () => {
    setMsg({ type: "", text: "" });
    setLines(
      (order.items || []).map((it) => ({
        key: `${it.pid}:${it.sellMode === "LOOSE" ? "LOOSE" : "PACK"}`,
        pid: it.pid,
        name: it.name,
        sellMode: it.sellMode === "LOOSE" ? "LOOSE" : "PACK",
        unitLabel: it.unitLabel || (it.sellMode === "LOOSE" ? "Unit" : "Pack"),
        price: Number(it.price || 0),
        qty: Number(it.qty || 1),
        batchNo: it.batchNo || "",
        expiryDate: it.expiryDate || "",
      }))
    );
    setDiscount(Number(order.discount || 0));
    setReason("");
    setAddPid("");
    setAddMode("PACK");
    setAddQty(1);
    setEditing(true);
  };

  const productOptions = useMemo(
    () =>
      products
        .filter((p) => p.active !== false)
        .map((p) => ({
          value: p._id,
          label: p.name,
          sublabel: `Stock: ${p.stock}${p.allowLooseSale && p.unitsPerPack > 1 ? ` + ${p.looseUnits || 0} ${p.unitLabel || "Tab"}` : ""} · ₹${Number(p.price).toFixed(2)}`,
          keywords: `${p.name} ${p.genericName || ""} ${p.batchNo || ""}`,
        })),
    [products]
  );

  const selectedAddProd = addPid ? productMap.get(addPid) : null;
  const canAddLoose =
    Boolean(selectedAddProd?.allowLooseSale) && Number(selectedAddProd?.unitsPerPack || 1) > 1;

  function handleAddLine() {
    if (!selectedAddProd) return;
    const mode = canAddLoose && addMode === "LOOSE" ? "LOOSE" : "PACK";
    const key = `${selectedAddProd._id}:${mode}`;
    const qtyToAdd = Math.max(1, Math.floor(Number(addQty) || 1));
    const packSize = Math.max(1, Math.floor(Number(selectedAddProd.unitsPerPack || 1)));
    const isLoose = mode === "LOOSE";
    const unitPrice = isLoose
      ? Math.round((Number(selectedAddProd.price) / packSize) * 100) / 100
      : Number(selectedAddProd.price);
    const unitLabel = isLoose ? selectedAddProd.unitLabel || "Unit" : "Pack";

    setLines((prev) => {
      const idx = prev.findIndex((l) => l.key === key);
      if (idx >= 0) {
        return prev.map((l, i) => (i === idx ? { ...l, qty: l.qty + qtyToAdd } : l));
      }
      return [
        ...prev,
        {
          key,
          pid: selectedAddProd._id,
          name: isLoose ? `${selectedAddProd.name} (Loose ${unitLabel})` : selectedAddProd.name,
          sellMode: mode,
          unitLabel,
          price: unitPrice,
          qty: qtyToAdd,
          batchNo: selectedAddProd.batchNo || "",
          expiryDate: selectedAddProd.expiryDate || "",
        },
      ];
    });
    setAddPid("");
    setAddMode("PACK");
    setAddQty(1);
    setMsg((m) => (m.type === "error" ? { type: "", text: "" } : m));
  }

  const updateLineQty = (key, nextQty) => {
    const q = Math.floor(Number(nextQty) || 0);
    if (q <= 0) {
      setLines((prev) => prev.filter((l) => l.key !== key));
    } else {
      setLines((prev) => prev.map((l) => (l.key === key ? { ...l, qty: q } : l)));
    }
  };

  const oldTotal = Number(order.total || 0);
  const deliveryFee = order.source === "POS" ? 0 : Number(order.deliveryFee || 0);
  const newSubtotal = lines.reduce((s, l) => s + Number(l.price) * l.qty, 0);
  const clampedDisc = Math.max(0, Math.min(newSubtotal, Number(discount || 0)));
  const newTotal =
    lines.length === 0
      ? 0
      : Math.max(0, Math.round((newSubtotal - clampedDisc + deliveryFee) * 100) / 100);
  const diff = Math.round((newTotal - oldTotal) * 100) / 100;

  async function cancelEntireOrder() {
    const ok = window.confirm(
      `Cancel entire order ${order.invoiceNo || String(order._id || "").slice(-8)} and restore all stock automatically?`
    );
    if (!ok) return;
    setBusy(true);
    setMsg({ type: "", text: "" });
    try {
      const r = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: order._id,
          status: "Cancelled",
          note: reason.trim() || "All items returned — order cancelled via bill editor",
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMsg({ type: "error", text: j.error || "Could not cancel order." });
      } else {
        setEditing(false);
        if (typeof onSaved === "function") {
          await onSaved("Entire order cancelled and stock restored automatically.");
        }
      }
    } catch {
      setMsg({ type: "error", text: "Network error. Please try again." });
    }
    setBusy(false);
  }

  async function saveChanges() {
    if (!lines.length) {
      await cancelEntireOrder();
      return;
    }
    setBusy(true);
    setMsg({ type: "", text: "" });
    try {
      const r = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: order._id,
          action: "edit-items",
          items: lines.map((l) => ({ pid: l.pid, qty: l.qty, sellMode: l.sellMode })),
          discount: clampedDisc,
          reason,
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMsg({ type: "error", text: j.error || "Could not update order items." });
      } else {
        setEditing(false);
        if (typeof onSaved === "function") await onSaved(j.summary || "Order bill updated.");
      }
    } catch {
      setMsg({ type: "error", text: "Network error. Please try again." });
    }
    setBusy(false);
  }

  return (
    <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wide text-gray-700">
            Bill Items ({(order.items || []).length})
          </h2>
          <p className="text-[11px] text-gray-500">
            Return medicines, reduce loose tablets, or add new items directly to this bill.
          </p>
        </div>
        {order.status !== "Cancelled" && !editing && (
          <button
            type="button"
            onClick={startEdit}
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-mint-soft px-4 py-2 text-xs font-bold text-forest transition hover:bg-forest hover:text-white"
          >
            <Pencil className="h-3.5 w-3.5" /> Edit Bill / Return / Add Item
          </button>
        )}
      </div>

      {!editing ? (
        <div className="overflow-x-auto rounded-xl border border-gray-200">
          <table className="min-w-full divide-y divide-gray-100 text-left text-xs tabular-nums">
            <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
              <tr>
                <th className="px-4 py-2.5">Medicine</th>
                <th className="px-4 py-2.5">Batch / Exp</th>
                <th className="px-4 py-2.5 text-right">Rate</th>
                <th className="px-4 py-2.5 text-center">Qty</th>
                <th className="px-4 py-2.5 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {(order.items || []).map((it, i) => (
                <tr key={`${it.pid}-${i}`}>
                  <td className="px-4 py-2.5 font-semibold text-gray-900">
                    {it.name}
                    {it.sellMode === "LOOSE" && (
                      <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-amber-900">
                        Loose
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-gray-500">
                    <span className="font-mono">{it.batchNo || "—"}</span>
                    {it.expiryDate ? ` · ${it.expiryDate}` : ""}
                  </td>
                  <td className="px-4 py-2.5 text-right">₹{Number(it.price || 0).toFixed(2)}</td>
                  <td className="px-4 py-2.5 text-center font-bold">
                    {it.qty} {it.unitLabel || ""}
                  </td>
                  <td className="px-4 py-2.5 text-right font-bold text-gray-900">
                    {formatINR(Number(it.price || 0) * Number(it.qty || 0))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-4 rounded-xl border border-emerald-200 bg-mint-soft/30 p-4 text-xs">
          {msg.text && (
            <div
              role="alert"
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 font-medium ${
                msg.type === "error"
                  ? "border-red-200 bg-red-50 text-red-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-900"
              }`}
            >
              {msg.type === "error" ? <AlertTriangle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}
              {msg.text}
            </div>
          )}

          {/* Existing Editable Lines */}
          <div className="space-y-2">
            {lines.length === 0 ? (
              <div className="space-y-2.5 rounded-lg border border-dashed border-amber-300 bg-amber-50/70 p-4 text-center">
                <p className="font-medium text-amber-950">
                  All items removed from this bill. Add a replacement medicine below, or cancel the entire order to restore stock.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={cancelEntireOrder}
                  className="inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-red-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  <Ban className="h-3.5 w-3.5" /> Cancel Entire Order &amp; Restock
                </button>
              </div>
            ) : (
              lines.map((l) => (
                <div
                  key={l.key}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-gray-900">
                      {l.name}
                      {l.sellMode === "LOOSE" && (
                        <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-amber-900">
                          Loose {l.unitLabel}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-gray-500 tabular-nums">
                      ₹{l.price.toFixed(2)} × {l.qty} ={" "}
                      <strong className="text-gray-900">{formatINR(l.price * l.qty)}</strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateLineQty(l.key, l.qty - 1)}
                      className="rounded-lg border border-gray-200 bg-gray-50 p-1.5 hover:bg-gray-100"
                      title="Decrease / Return 1"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      value={l.qty}
                      onChange={(e) => updateLineQty(l.key, e.target.value)}
                      className="w-14 rounded-lg border border-gray-200 px-2 py-1 text-center font-bold tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => updateLineQty(l.key, l.qty + 1)}
                      className="rounded-lg border border-gray-200 bg-gray-50 p-1.5 hover:bg-gray-100"
                      title="Add 1 more"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateLineQty(l.key, 0)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                      title="Return entire line"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Return
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Add New Medicine to This Bill */}
          <div className="space-y-2 rounded-xl border border-gray-200 bg-white p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-forest">
              + Add Another Medicine to This Bill
            </div>
            <div className="grid items-end gap-2 sm:grid-cols-12">
              <div className="sm:col-span-6">
                <SearchableSelect
                  options={productOptions}
                  value={addPid}
                  onChange={(val) => {
                    setAddPid(val);
                    setAddMode("PACK");
                  }}
                  placeholder="Search medicine to add..."
                  searchPlaceholder="Type medicine name, salt, batch..."
                />
              </div>
              {canAddLoose && (
                <div className="sm:col-span-2">
                  <select
                    value={addMode}
                    onChange={(e) => setAddMode(e.target.value)}
                    className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-xs font-semibold"
                  >
                    <option value="PACK">Strip ({selectedAddProd.unitsPerPack})</option>
                    <option value="LOOSE">Loose {selectedAddProd.unitLabel || "Tab"}</option>
                  </select>
                </div>
              )}
              <div className={canAddLoose ? "sm:col-span-2" : "sm:col-span-3"}>
                <input
                  type="number"
                  min={1}
                  value={addQty}
                  onChange={(e) => setAddQty(e.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-center font-bold tabular-nums"
                  placeholder="Qty"
                />
              </div>
              <div className={canAddLoose ? "sm:col-span-2" : "sm:col-span-3"}>
                <button
                  type="button"
                  disabled={!selectedAddProd}
                  onClick={handleAddLine}
                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-forest px-3 py-2 text-xs font-semibold text-white hover:bg-forest-light disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>
            </div>
          </div>

          {/* Discount + Reason + Live Total Diff */}
          <div className="grid gap-3 sm:grid-cols-12">
            <label className="space-y-1 font-semibold text-gray-800 sm:col-span-3">
              Bill Discount (₹)
              <input
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-bold tabular-nums"
              />
            </label>
            <label className="space-y-1 font-semibold text-gray-800 sm:col-span-9">
              Reason / Audit Note (Recorded in Tracking History)
              <input
                maxLength={160}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Customer returned 1 strip / Added extra fever medicine"
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-normal"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3">
            <div className="space-y-0.5 tabular-nums">
              <div className="text-[11px] text-gray-500">
                Old Total: <strong>{formatINR(oldTotal)}</strong> → New Total:{" "}
                <strong className="text-sm text-gray-900">{formatINR(newTotal)}</strong>
              </div>
              {diff !== 0 && (
                <div className={`text-xs font-bold ${diff < 0 ? "text-emerald-700" : "text-amber-700"}`}>
                  {diff < 0
                    ? `Refund / Return Adjustment: ${formatINR(Math.abs(diff))}`
                    : `Extra Payable: +${formatINR(diff)}`}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
              >
                <X className="h-3.5 w-3.5" /> Discard
              </button>
              {lines.length === 0 ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={cancelEntireOrder}
                  className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-red-700 disabled:opacity-50"
                >
                  {busy ? <RotateCcw className="h-3.5 w-3.5 animate-spin" /> : <Ban className="h-3.5 w-3.5" />}
                  {busy ? "Cancelling..." : "Cancel Order & Restock"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={saveChanges}
                  className="inline-flex items-center gap-1.5 rounded-full bg-forest px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-forest-light disabled:opacity-50"
                >
                  {busy ? <RotateCcw className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  {busy ? "Saving..." : "Save Bill & Update Stock"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
