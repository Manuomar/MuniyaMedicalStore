"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Save, ArrowLeft, AlertTriangle, Sparkles } from "lucide-react";
import { CATEGORIES, GST_RATES, SCHEDULE_CODES } from "../../../lib/constants";
import { calcPharmacyMargin, formatINR } from "../../../lib/validate";
import SearchableSelect from "./SearchableSelect";
import AddHsnModal from "./AddHsnModal";

const todayISO = () => new Date().toISOString().slice(0, 10);

const blankRow = (isNew = false) => ({
  isNew,
  pid: "",
  name: "",
  genericName: "",
  manufacturer: "",
  packSize: "",
  lowStockAt: 10,
  category: "Medicines",
  schedule: "OTC",
  hsn: "3004",
  hsnLabel: "",
  customHsn: false,
  batchNo: "",
  expiryDate: "",
  qty: 1,
  freeQty: 0,
  purchaseRate: "",
  mrp: "",
  sellingPrice: "",
  gstRate: 12,
});

export default function PurchaseBillForm({ billId, initialAgentId = "", initialPid = "" }) {
  const router = useRouter();
  const [products, setProducts] = useState([]);
  const [agents, setAgents] = useState([]);
  const [catList, setCatList] = useState(CATEGORIES);
  const [catRecords, setCatRecords] = useState([]);
  const [hsnModalRowIdx, setHsnModalRowIdx] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [billNo, setBillNo] = useState("");
  const [billDate, setBillDate] = useState(todayISO());
  const [agentId, setAgentId] = useState("");
  const [items, setItems] = useState([blankRow(false)]);
  const [discount, setDiscount] = useState(0);
  const [paymentStatus, setPaymentStatus] = useState("Pending");
  const [paymentMethod, setPaymentMethod] = useState("Credit");
  const [paidAmount, setPaidAmount] = useState(0);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/products").then((r) => (r.ok ? r.json() : [])),
      fetch("/api/admin/agents").then((r) => (r.ok ? r.json() : [])),
      fetch("/api/admin/categories").then((r) => (r.ok ? r.json() : [])),
      billId
        ? fetch(`/api/admin/purchase?id=${billId}`).then((r) => (r.ok ? r.json() : null))
        : Promise.resolve(null),
    ])
      .then(([pr, ag, cats, bill]) => {
        if (Array.isArray(pr)) setProducts(pr);
        if (Array.isArray(ag)) setAgents(ag);
        if (Array.isArray(cats) && cats.length) {
          const activeCats = cats.filter((c) => c.active !== false);
          setCatRecords(activeCats);
          setCatList(activeCats.map((c) => c.name));
        }
        if (bill) {
          setBillNo(bill.billNo || "");
          setBillDate(bill.billDate || todayISO());
          setAgentId(bill.agentId || "");
          setItems(
            bill.items?.length
              ? bill.items.map((it) => ({
                  ...blankRow(false),
                  ...it,
                  freeQty: it.freeQty ?? 0,
                  sellingPrice: it.sellingPrice ?? it.mrp ?? "",
                }))
              : [blankRow(false)]
          );
          setDiscount(bill.discount ?? 0);
          setPaymentStatus(bill.paymentStatus || "Pending");
          setPaymentMethod(bill.paymentMethod || "Credit");
          setPaidAmount(bill.paidAmount ?? 0);
          setNotes(bill.notes || "");
        } else if (billId) {
          setError("Purchase bill not found.");
        } else {
          if (initialAgentId) setAgentId(initialAgentId);
          if (initialPid && Array.isArray(pr)) {
            const p = pr.find((x) => x._id === initialPid);
            if (p) {
              setItems([
                {
                  ...blankRow(false),
                  isNew: false,
                  pid: p._id,
                  name: p.name,
                  category: p.category || "Medicines",
                  schedule: p.schedule || "OTC",
                  hsn: p.hsn || "3004",
                  batchNo: p.batchNo || "",
                  expiryDate: p.expiryDate || "",
                  mrp: p.mrp ?? p.price,
                  sellingPrice: p.price ?? p.mrp,
                  purchaseRate: p.purchasePrice ?? "",
                  gstRate: p.gstRate ?? 12,
                },
              ]);
              if (!initialAgentId && p.agentId) setAgentId(p.agentId);
            }
          }
        }
      })
      .finally(() => setLoading(false));
  }, [billId, initialAgentId, initialPid]);

  const totals = useMemo(() => {
    const subtotal = items.reduce(
      (s, r) => s + Number(r.purchaseRate || 0) * Math.max(0, Number(r.qty || 0)),
      0
    );
    const gstAmount = items.reduce(
      (s, r) =>
        s + Number(r.purchaseRate || 0) * Math.max(0, Number(r.qty || 0)) * (Number(r.gstRate || 0) / 100),
      0
    );
    const totalUnits = items.reduce(
      (s, r) => s + Math.max(0, Number(r.qty || 0)) + Math.max(0, Number(r.freeQty || 0)),
      0
    );
    const estProfit = items.reduce((s, r) => {
      const m = calcPharmacyMargin({
        purchaseRate: r.purchaseRate,
        qty: r.qty,
        freeQty: r.freeQty,
        mrp: r.mrp,
        sellingPrice: r.sellingPrice !== "" ? r.sellingPrice : r.mrp,
        gstRate: r.gstRate,
      });
      return s + (m.hasData ? m.totalProfit : 0);
    }, 0);
    const disc = Math.max(0, Number(discount || 0));
    const total = Math.max(0, subtotal + gstAmount - disc);
    return { subtotal, gstAmount, halfGst: gstAmount / 2, disc, total, totalUnits, estProfit };
  }, [items, discount]);

  const agentOptions = useMemo(
    () =>
      agents
        .filter((a) => a.active !== false || a._id === agentId)
        .map((a) => ({
          value: a._id,
          label: a.name,
          sublabel: [a.company, a.gstin, a.phone].filter(Boolean).join(" · "),
          keywords: `${a.name} ${a.company || ""} ${a.gstin || ""} ${a.phone || ""}`,
        })),
    [agents, agentId]
  );

  const productOptions = useMemo(() => {
    const selectedIds = new Set(items.map((it) => it.pid).filter(Boolean));
    return products
      .filter((p) => p.active !== false || selectedIds.has(p._id))
      .map((p) => ({
        value: p._id,
        label: p.name,
        sublabel: `Stock: ${p.stock} · MRP ₹${Number(p.mrp).toFixed(2)} · GST ${p.gstRate ?? 12}%${p.batchNo ? ` · B:${p.batchNo}` : ""}`,
        keywords: `${p.name} ${p.genericName || ""} ${p.manufacturer || ""} ${p.batchNo || ""} ${p.gtin || ""}`,
      }));
  }, [products, items]);

  const categoryOptions = useMemo(() => catList.map((c) => ({ value: c, label: c })), [catList]);
  const scheduleOptions = useMemo(() => SCHEDULE_CODES.map((sc) => ({ value: sc, label: sc })), []);

  function updateRow(idx, patch) {
    setItems((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  }

  function handleSelectProduct(idx, pid) {
    const p = products.find((x) => x._id === pid);
    if (!p) return updateRow(idx, { pid: "", name: "" });
    updateRow(idx, {
      isNew: false,
      pid: p._id,
      name: p.name,
      category: p.category || "Medicines",
      schedule: p.schedule || "OTC",
      hsn: p.hsn || "3004",
      hsnLabel: "",
      customHsn: false,
      batchNo: p.batchNo || "",
      expiryDate: p.expiryDate || "",
      mrp: p.mrp ?? p.price,
      sellingPrice: p.price ?? p.mrp,
      purchaseRate: p.purchasePrice ?? "",
      gstRate: p.gstRate ?? 12,
    });
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const selectedAgent = agents.find((a) => a._id === agentId);
    const payload = {
      ...(billId ? { _id: billId } : {}),
      billNo,
      billDate,
      agentId,
      agentName: selectedAgent
        ? selectedAgent.company
          ? `${selectedAgent.name} (${selectedAgent.company})`
          : selectedAgent.name
        : "",
      items,
      discount: Number(discount || 0),
      paymentStatus,
      paymentMethod,
      paidAmount: Number(paidAmount || 0),
      notes,
    };

    try {
      const r = await fetch("/api/admin/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setError(j.error || "Could not save purchase bill.");
      else router.push("/admin/purchases");
    } catch {
      setError("Network error. Please try again.");
    }
    setBusy(false);
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-8 text-sm text-gray-500">
        Loading purchase bill...
      </div>
    );
  }

  return (
    <>
    <form onSubmit={submit} className="space-y-6 rounded-xl border border-gray-200 bg-white p-6 text-xs">
      {/* Marg ERP tip banner */}
      <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-gold-soft px-3.5 py-2.5 text-xs text-forest">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          <strong>Smart Entry (Marg ERP Style):</strong> Buying a brand-new medicine? Click{" "}
          <strong>&ldquo;+ New Item&rdquo;</strong> directly inside any row — it will automatically
          create the product in your catalog and add its stock (including Free Qty) when you save the bill.
        </span>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {/* Bill Header */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="space-y-1.5 font-semibold text-gray-800">
          Supplier Bill / Invoice No. *
          <input
            required
            maxLength={60}
            value={billNo}
            onChange={(e) => setBillNo(e.target.value.toUpperCase())}
            placeholder="e.g. APD/26-27/0412"
            className="w-full rounded-lg border border-gray-200 px-3 py-2 font-mono text-sm font-normal uppercase"
          />
        </label>
        <label className="space-y-1.5 font-semibold text-gray-800">
          Bill Date *
          <input
            required
            type="date"
            value={billDate}
            onChange={(e) => setBillDate(e.target.value)}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
          />
        </label>
        <div className="space-y-1.5 font-semibold text-gray-800">
          <span>Supplier / Agent (Optional)</span>
          <SearchableSelect
            options={agentOptions}
            value={agentId}
            onChange={(val) => setAgentId(val)}
            placeholder="— Direct / Walk-in Purchase —"
            searchPlaceholder="Search supplier, company, GSTIN..."
          />
        </div>
      </div>

      {/* Itemized Rows */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-gray-900">
            Purchased Items ({items.length} row{items.length !== 1 ? "s" : ""} · {totals.totalUnits} total stock units)
          </h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setItems((prev) => [...prev, blankRow(false)])}
              className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 font-semibold text-gray-800 hover:bg-gray-50"
            >
              <Plus className="h-3.5 w-3.5" /> Add Existing Row
            </button>
            <button
              type="button"
              onClick={() => setItems((prev) => [...prev, blankRow(true)])}
              className="inline-flex items-center gap-1 rounded-lg border border-forest bg-gold-soft px-3 py-1.5 font-semibold text-forest hover:bg-emerald-100"
            >
              <Sparkles className="h-3.5 w-3.5" /> + New Product Row
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {items.map((row, idx) => {
            const m = calcPharmacyMargin({
              purchaseRate: row.purchaseRate,
              qty: row.qty,
              freeQty: row.freeQty,
              mrp: row.mrp,
              sellingPrice: row.sellingPrice !== "" ? row.sellingPrice : row.mrp,
              gstRate: row.gstRate,
            });
            const lineTotal = m.lineGrossPurchase;

            return (
              <div
                key={idx}
                className={`space-y-3 rounded-xl border p-4 ${
                  row.isNew ? "border-forest/40 bg-emerald-50/30" : "border-gray-200 bg-gray-50/40"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-gray-500">#{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateRow(idx, {
                          isNew: !row.isNew,
                          pid: "",
                          name: row.isNew ? "" : row.name,
                        })
                      }
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                        row.isNew
                          ? "border-forest bg-forest text-white"
                          : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      {row.isNew ? "New Product (Auto-Create)" : "Switch to + New Item"}
                    </button>
                    {m.hasData && (
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                          m.aboveMrp
                            ? "bg-red-100 text-red-800"
                            : m.marginPct >= 15
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {m.aboveMrp ? "DPCO: Selling > MRP!" : `True Margin: ${m.marginPct}% (${formatINR(m.profitPerUnit)}/unit)`}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-gray-900 tabular-nums">
                      {formatINR(lineTotal)}
                    </span>
                    <button
                      type="button"
                      disabled={items.length === 1}
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded p-1 text-red-600 hover:bg-red-50 disabled:opacity-30"
                      title="Remove row"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Product picker OR New Product inline fields */}
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {row.isNew ? (
                    <>
                      <label className="space-y-1 font-semibold text-gray-700 sm:col-span-2">
                        New Medicine Name *
                        <input
                          required
                          maxLength={120}
                          value={row.name}
                          onChange={(e) => updateRow(idx, { name: e.target.value })}
                          placeholder="e.g. Azithromycin 500mg Strip"
                          className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-normal"
                        />
                      </label>
                      <div className="space-y-1 font-semibold text-gray-700">
                        <span>Category</span>
                        <SearchableSelect
                          options={categoryOptions}
                          value={row.category || "Medicines"}
                          onChange={(val) => {
                            const nextCat = val || "Medicines";
                            const preset = catRecords.find((c) => c.name === nextCat);
                            if (preset) {
                              updateRow(idx, {
                                category: nextCat,
                                hsn: preset.hsn || row.hsn || "3004",
                                customHsn: false,
                                hsnLabel: "",
                                gstRate: preset.defaultGst ?? row.gstRate ?? 12,
                                schedule: preset.defaultSchedule || row.schedule || "OTC",
                                lowStockAt: preset.defaultLowStock ?? row.lowStockAt ?? 10,
                                packSize: row.packSize || preset.defaultPackUnit || "",
                              });
                            } else {
                              updateRow(idx, { category: nextCat, customHsn: false, hsnLabel: "" });
                            }
                          }}
                          placeholder="Category..."
                          searchPlaceholder="Search category..."
                          clearable={false}
                        />
                      </div>
                      <div className="space-y-1 font-semibold text-gray-700">
                        <span>Schedule</span>
                        <SearchableSelect
                          options={scheduleOptions}
                          value={row.schedule || "OTC"}
                          onChange={(val) => updateRow(idx, { schedule: val || "OTC" })}
                          placeholder="Schedule..."
                          searchPlaceholder="OTC, H, H1, X..."
                          clearable={false}
                        />
                      </div>
                      <label className="space-y-1 font-semibold text-gray-700">
                        Salt / Generic Name
                        <input
                          maxLength={160}
                          value={row.genericName || ""}
                          onChange={(e) => updateRow(idx, { genericName: e.target.value })}
                          placeholder="e.g. Paracetamol 500mg"
                          className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-normal"
                        />
                      </label>
                      <label className="space-y-1 font-semibold text-gray-700">
                        Manufacturer / Brand
                        <input
                          maxLength={120}
                          value={row.manufacturer || ""}
                          onChange={(e) => updateRow(idx, { manufacturer: e.target.value })}
                          placeholder="e.g. Cipla, Sun Pharma"
                          className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-normal"
                        />
                      </label>
                      <label className="space-y-1 font-semibold text-gray-700">
                        Pack Size
                        <input
                          maxLength={60}
                          value={row.packSize || ""}
                          onChange={(e) => updateRow(idx, { packSize: e.target.value })}
                          placeholder="Strip of 10"
                          className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-normal"
                        />
                      </label>
                      <label className="space-y-1 font-semibold text-gray-700">
                        Low-Stock Alert
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={row.lowStockAt ?? 10}
                          onChange={(e) => updateRow(idx, { lowStockAt: e.target.value })}
                          className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-normal tabular-nums"
                        />
                      </label>
                    </>
                  ) : (
                    <div className="space-y-1 font-semibold text-gray-700 sm:col-span-2 lg:col-span-4">
                      <span>Select Existing Product *</span>
                      <SearchableSelect
                        required
                        options={productOptions}
                        value={row.pid}
                        onChange={(val) => handleSelectProduct(idx, val)}
                        placeholder="Search & choose medicine from catalog..."
                        searchPlaceholder="Type medicine name, salt, batch, barcode..."
                      />
                    </div>
                  )}

                  <label className="space-y-1 font-semibold text-gray-700">
                    Batch No.
                    <input
                      value={row.batchNo}
                      onChange={(e) => updateRow(idx, { batchNo: e.target.value.toUpperCase() })}
                      placeholder="AB2601"
                      className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-normal uppercase"
                    />
                  </label>
                  <label className="space-y-1 font-semibold text-gray-700">
                    Expiry (YYYY-MM)
                    <input
                      value={row.expiryDate}
                      onChange={(e) => updateRow(idx, { expiryDate: e.target.value })}
                      placeholder="2028-06"
                      className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-normal"
                    />
                  </label>
                  <label className="space-y-1 font-semibold text-gray-700">
                    Qty (Billed) *
                    <input
                      required
                      type="number"
                      min="1"
                      step="1"
                      value={row.qty}
                      onChange={(e) => updateRow(idx, { qty: e.target.value })}
                      className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-normal tabular-nums"
                    />
                  </label>
                  <label className="space-y-1 font-semibold text-gray-700">
                    Free Qty (Scheme)
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={row.freeQty ?? 0}
                      onChange={(e) => updateRow(idx, { freeQty: e.target.value })}
                      className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-normal tabular-nums"
                    />
                  </label>

                  <label className="space-y-1 font-semibold text-gray-700">
                    Purchase Rate (₹) *
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      value={row.purchaseRate}
                      onChange={(e) => updateRow(idx, { purchaseRate: e.target.value })}
                      className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-normal tabular-nums"
                    />
                  </label>
                  <label className="space-y-1 font-semibold text-gray-700">
                    MRP (₹)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={row.mrp}
                      onChange={(e) =>
                        updateRow(idx, {
                          mrp: e.target.value,
                          sellingPrice: row.sellingPrice === "" ? e.target.value : row.sellingPrice,
                        })
                      }
                      className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-normal tabular-nums"
                    />
                  </label>
                  <label className="space-y-1 font-semibold text-gray-700">
                    Selling Price (₹ ≤ MRP)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={row.sellingPrice}
                      onChange={(e) => updateRow(idx, { sellingPrice: e.target.value })}
                      className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-normal tabular-nums"
                    />
                  </label>
                  {/* Dependent HSN Code Dropdown + Custom HSN auto-save */}
                  {(() => {
                    const preset = catRecords.find((c) => c.name === (row.category || "Medicines"));
                    const activeExtras = (Array.isArray(preset?.extraHsn) ? preset.extraHsn : []).filter(
                      (ex) => ex?.code && ex.active !== false
                    );
                    const hsnChoices = preset
                      ? [
                          { code: preset.hsn || "3004", gst: preset.defaultGst ?? 12, label: "Primary" },
                          ...activeExtras,
                        ]
                      : [{ code: "3004", gst: 12, label: "Default" }];
                    const selectVal = row.customHsn
                      ? "__custom__"
                      : hsnChoices.some((ch) => String(ch.code).toUpperCase() === String(row.hsn || "").toUpperCase())
                        ? String(row.hsn).toUpperCase()
                        : "__custom__";
                    return (
                      <div className="space-y-1 font-semibold text-gray-700">
                        <span>HSN Code</span>
                        <select
                          value={
                            hsnChoices.some((ch) => String(ch.code).toUpperCase() === String(row.hsn || "").toUpperCase())
                              ? String(row.hsn).toUpperCase()
                              : row.hsn || "3004"
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === "__custom__") {
                              setHsnModalRowIdx(idx);
                              return;
                            }
                            const chosen = hsnChoices.find((ch) => String(ch.code).toUpperCase() === val);
                            updateRow(idx, {
                              customHsn: false,
                              hsnLabel: "",
                              hsn: val,
                              ...(chosen ? { gstRate: chosen.gst } : {}),
                            });
                          }}
                          className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs font-normal"
                        >
                          {hsnChoices.map((ch) => (
                            <option key={ch.code} value={String(ch.code).toUpperCase()}>
                              {ch.code} · {ch.gst}%{ch.label ? ` (${ch.label})` : ""}
                            </option>
                          ))}
                          {row.hsn &&
                            !hsnChoices.some((ch) => String(ch.code).toUpperCase() === String(row.hsn).toUpperCase()) && (
                              <option value={String(row.hsn).toUpperCase()}>
                                {String(row.hsn).toUpperCase()} · {row.gstRate ?? 12}% (Saved)
                              </option>
                            )}
                          <option value="__custom__">+ Add New HSN...</option>
                        </select>
                      </div>
                    );
                  })()}
                  <label className="space-y-1 font-semibold text-gray-700">
                    GST %
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={row.gstRate}
                      onChange={(e) => updateRow(idx, { gstRate: e.target.value })}
                      placeholder="e.g. 5, 12, 18, 28"
                      className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-normal tabular-nums"
                    />
                    <span className="flex flex-wrap gap-1 pt-0.5 font-normal">
                      {GST_RATES.map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => updateRow(idx, { gstRate: g })}
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                            Number(row.gstRate) === g
                              ? "border-forest bg-gold-soft text-forest"
                              : "border-gray-200 bg-white text-gray-600 hover:border-forest"
                          }`}
                        >
                          {g}%
                        </button>
                      ))}
                    </span>
                  </label>
                </div>

                {/* Live GST / Landing Cost / Margin Breakdown per Row */}
                {m.hasData && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-[11px] text-gray-600 tabular-nums">
                    <span>Eff. Cost (ex-GST): <strong className="text-gray-900">{formatINR(m.effExGstCost)}</strong></span>
                    <span>Landing (incl. GST): <strong className="text-gray-900">{formatINR(m.effLandingCost)}</strong></span>
                    <span>Sell (ex-GST): <strong className="text-gray-900">{formatINR(m.exGstSell)}</strong></span>
                    <span>ITC/u: <strong className="text-emerald-700">{formatINR(m.inputItcPerUnit)}</strong></span>
                    <span>Out GST/u: <strong className="text-gray-800">{formatINR(m.outputGstPerUnit)}</strong></span>
                    <span>Net GST/u: <strong className="text-amber-800">{formatINR(m.netGstPerUnit)}</strong></span>
                    <span>Markup: <strong className="text-gray-900">{m.markupPct}%</strong></span>
                    <span className="ml-auto font-bold text-emerald-800">
                      Est. Profit ({m.totalUnits} u): {formatINR(m.totalProfit)}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Payment & Totals */}
      <div className="grid gap-6 border-t border-gray-100 pt-5 lg:grid-cols-12">
        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
          <label className="space-y-1.5 font-semibold text-gray-800">
            Payment Status
            <select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal"
            >
              <option value="Paid">Paid</option>
              <option value="Pending">Pending</option>
              <option value="Partial">Partial</option>
            </select>
          </label>
          <label className="space-y-1.5 font-semibold text-gray-800">
            Payment Mode
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal"
            >
              {["Credit", "Cash", "UPI", "Bank Transfer", "Cheque"].map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </label>
          {paymentStatus === "Partial" && (
            <label className="space-y-1.5 font-semibold text-gray-800 sm:col-span-2">
              Paid Amount (₹)
              <input
                type="number"
                min="0"
                step="0.01"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
              />
            </label>
          )}
          <label className="space-y-1.5 font-semibold text-gray-800 sm:col-span-2">
            Notes (Optional)
            <textarea
              rows={2}
              maxLength={400}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Transport details, due date, scheme info..."
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
            />
          </label>
        </div>

        <div className="space-y-2 rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm lg:col-span-5">
          <div className="flex justify-between text-gray-600 tabular-nums">
            <span>Taxable Subtotal (ex-GST)</span>
            <span>{formatINR(totals.subtotal)}</span>
          </div>
          <div className="flex justify-between text-xs text-gray-500 tabular-nums">
            <span>CGST ({formatINR(totals.halfGst)}) + SGST ({formatINR(totals.halfGst)})</span>
            <span>{formatINR(totals.gstAmount)}</span>
          </div>
          <div className="flex items-center justify-between gap-2 text-gray-600">
            <span>Bill Discount (₹)</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              className="w-28 rounded-md border border-gray-200 bg-white px-2 py-1 text-right text-xs tabular-nums"
            />
          </div>
          <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-bold text-gray-900 tabular-nums">
            <span>Bill Total (Input ITC incl.)</span>
            <span>{formatINR(totals.total)}</span>
          </div>
          <div className="flex flex-wrap justify-between gap-1 pt-1 text-[11px] tabular-nums">
            <span className="text-gray-500">Stock added: <strong>{totals.totalUnits}</strong> units (Qty + Free)</span>
            <span className="font-bold text-emerald-800">Est. Total Profit: {formatINR(totals.estProfit)}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
        <Link
          href="/admin/purchases"
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Purchase Bills
        </Link>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-lg bg-forest px-6 py-2.5 text-sm font-semibold text-white hover:bg-forest-light disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {busy ? "Saving..." : billId ? "Update Purchase Bill" : "Save Bill & Update Stock"}
        </button>
      </div>
    </form>

    <AddHsnModal
      open={hsnModalRowIdx !== null}
      categoryRecord={
        hsnModalRowIdx !== null
          ? catRecords.find((c) => c.name === (items[hsnModalRowIdx]?.category || "Medicines"))
          : null
      }
      initialGst={hsnModalRowIdx !== null ? items[hsnModalRowIdx]?.gstRate ?? 12 : 12}
      onClose={() => setHsnModalRowIdx(null)}
      onAdded={({ code, gst, label, updatedCategory }) => {
        if (updatedCategory?._id) {
          setCatRecords((prev) =>
            prev.map((c) => (c._id === updatedCategory._id ? updatedCategory : c))
          );
        }
        if (hsnModalRowIdx !== null) {
          updateRow(hsnModalRowIdx, {
            hsn: code,
            gstRate: gst,
            hsnLabel: label || "",
            customHsn: false,
          });
        }
      }}
    />
    </>
  );
}
