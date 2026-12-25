"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Save, Upload, AlertTriangle, ArrowLeft, Calculator } from "lucide-react";
import { CATEGORIES, GST_RATES, SCHEDULES } from "../../../lib/constants";
import { calcPharmacyMargin, formatINR } from "../../../lib/validate";
import SearchableSelect from "./SearchableSelect";
import AddHsnModal from "./AddHsnModal";

const BLANK = {
  name: "",
  genericName: "",
  category: "Medicines",
  manufacturer: "",
  packSize: "",
  countryOfOrigin: "India",
  mrp: "",
  price: "",
  purchasePrice: "",
  ptr: "",
  ptc: "",
  gstRate: 12,
  hsn: "3004",
  gtin: "",
  stock: "",
  lowStockAt: 10,
  unitsPerPack: 1,
  unitLabel: "Tablet",
  allowLooseSale: false,
  looseUnits: 0,
  batchNo: "",
  expiryDate: "",
  schedule: "OTC",
  storageInfo: "",
  imageUrl: "",
  agentId: "",
  agentName: "",
  active: true,
};

export default function ProductForm({ productId }) {
  const router = useRouter();
  const [p, setP] = useState(BLANK);
  const [agents, setAgents] = useState([]);
  const [catList, setCatList] = useState(CATEGORIES);
  const [catRecords, setCatRecords] = useState([]);
  const [autoFillNote, setAutoFillNote] = useState("");
  const [customHsnMode, setCustomHsnMode] = useState(false);
  const [hsnLabel, setHsnLabel] = useState("");
  const [saveHsnToCategory, setSaveHsnToCategory] = useState(true);
  const [hsnModalOpen, setHsnModalOpen] = useState(false);
  const [hospitalMode, setHospitalMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(Boolean(productId));

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/agents").then((r) => (r.ok ? r.json() : [])),
      fetch("/api/admin/categories").then((r) => (r.ok ? r.json() : [])),
      fetch("/api/admin/settings").then((r) => (r.ok ? r.json() : {})),
      productId
        ? fetch(`/api/admin/product?id=${productId}`).then((r) => (r.ok ? r.json() : null))
        : Promise.resolve(null),
    ])
      .then(([ag, cats, st, prod]) => {
        if (Array.isArray(ag)) setAgents(ag);
        let activeCats = [];
        if (Array.isArray(cats) && cats.length) {
          activeCats = cats.filter((c) => c.active !== false);
          setCatRecords(activeCats);
          setCatList(activeCats.map((c) => c.name));
        }
        if (st?.isHospitalPharmacy) setHospitalMode(true);
        if (prod) {
          setP({ ...BLANK, ...prod, purchasePrice: prod.purchasePrice ?? "" });
          const preset = activeCats.find((c) => c.name === prod.category);
          if (preset && prod.hsn) {
            const knownCodes = new Set([
              String(preset.hsn || "3004").toUpperCase(),
              ...(Array.isArray(preset.extraHsn)
                ? preset.extraHsn.filter((ex) => ex?.code && ex.active !== false).map((ex) => String(ex.code).toUpperCase())
                : []),
            ]);
            if (!knownCodes.has(String(prod.hsn).toUpperCase())) {
              setCustomHsnMode(true);
            }
          }
        } else if (productId) setError("Product not found.");
      })
      .finally(() => setLoading(false));
  }, [productId]);

  const priceAboveMrp =
    p.price !== "" && p.mrp !== "" && Number(p.price) > Number(p.mrp);

  const margin = calcPharmacyMargin({
    purchaseRate: p.purchasePrice,
    qty: 1,
    freeQty: 0,
    mrp: p.mrp,
    sellingPrice: p.price,
    gstRate: p.gstRate ?? 12,
  });

  const mergedCats = p.category && !catList.includes(p.category) ? [p.category, ...catList] : catList;
  const categoryOptions = mergedCats.map((c) => ({ value: c, label: c }));
  const agentOptions = agents
    .filter((a) => a.active !== false || a._id === p.agentId)
    .map((a) => ({
      value: a._id,
      label: a.name,
      sublabel: [a.company, a.gstin, a.phone].filter(Boolean).join(" · "),
      keywords: `${a.name} ${a.company || ""} ${a.gstin || ""} ${a.phone || ""}`,
    }));
  const scheduleOptions = Object.values(SCHEDULES).map((s) => ({
    value: s.code,
    label: s.code,
    sublabel: s.fullLabel,
  }));

  async function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      const r = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const j = await r.json();
      if (r.ok && j.url) setP((prev) => ({ ...prev, imageUrl: j.url }));
      else setError(j.error || "Image upload failed.");
    } catch {
      setError("Network error while uploading image.");
    }
    setUploading(false);
  }

  async function submit(e) {
    e.preventDefault();
    if (priceAboveMrp) {
      setError("DPCO Rule: Selling price cannot exceed MRP.");
      return;
    }
    const cleanHsn = String(p.hsn || "").replace(/[^0-9A-Za-z]/g, "").toUpperCase();
    if (cleanHsn.length < 4) {
      setError("HSN code must be at least 4 characters (e.g. 3004, 9619).");
      return;
    }
    setBusy(true);
    setError("");
    const selectedAgent = agents.find((a) => a._id === p.agentId);
    const payload = {
      ...p,
      hsn: cleanHsn,
      hsnLabel: customHsnMode ? hsnLabel.trim() : "",
      saveHsnToCategory: customHsnMode ? saveHsnToCategory : false,
      agentName: selectedAgent
        ? selectedAgent.company
          ? `${selectedAgent.name} (${selectedAgent.company})`
          : selectedAgent.name
        : p.agentName || "",
    };
    try {
      const r = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setError(j.error || "Could not save product.");
      else router.push("/admin/products");
    } catch {
      setError("Network error. Please try again.");
    }
    setBusy(false);
  }

  if (loading) {
    return <div className="rounded-xl border border-gray-200 bg-white p-8 text-sm text-gray-500">Loading product...</div>;
  }

  return (
    <>
    <form onSubmit={submit} className="space-y-6 rounded-xl border border-gray-200 bg-white p-6 text-xs">
      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="space-y-1.5 font-semibold text-gray-800">
          Medicine / Brand Name *
          <input required maxLength={120} value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
        </label>
        <label className="space-y-1.5 font-semibold text-gray-800">
          Generic / Salt Composition
          <input maxLength={160} value={p.genericName || ""} onChange={(e) => setP({ ...p, genericName: e.target.value })} placeholder="e.g. Paracetamol IP 500mg" className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
        </label>
        <div className="space-y-1.5 font-semibold text-gray-800">
          <div className="flex items-center justify-between">
            <span>Category</span>
            <Link href="/admin/categories" className="text-[11px] font-semibold text-forest hover:underline">HSN Tree / Manage</Link>
          </div>
          <SearchableSelect
            options={categoryOptions}
            value={p.category}
            onChange={(val) => {
              const nextCat = val || "Medicines";
              const preset = catRecords.find((c) => c.name === nextCat);
              if (preset) {
                setCustomHsnMode(false);
                setHsnLabel("");
                setP((prev) => ({
                  ...prev,
                  category: nextCat,
                  hsn: preset.hsn || prev.hsn || "3004",
                  gstRate: preset.defaultGst ?? prev.gstRate ?? 12,
                  schedule: preset.defaultSchedule || prev.schedule || "OTC",
                  lowStockAt: preset.defaultLowStock ?? prev.lowStockAt ?? 10,
                  countryOfOrigin: preset.defaultCountry || prev.countryOfOrigin || "India",
                  packSize: prev.packSize || preset.defaultPackUnit || "",
                }));
                setAutoFillNote(
                  `Auto-filled from ${preset.name}: HSN ${preset.hsn || "3004"} · ${preset.defaultGst ?? 12}% GST · ${preset.defaultSchedule || "OTC"}`
                );
              } else {
                setP((prev) => ({ ...prev, category: nextCat }));
                setAutoFillNote("");
              }
            }}
            placeholder="Select category..."
            searchPlaceholder="Search category..."
            clearable={false}
          />
          {autoFillNote && (
            <p className="text-[10.5px] font-medium text-emerald-700">{autoFillNote}</p>
          )}
          {(() => {
            const preset = catRecords.find((c) => c.name === p.category);
            const extras = (Array.isArray(preset?.extraHsn) ? preset.extraHsn : []).filter(
              (ex) => ex?.code && ex.active !== false
            );
            if (!preset || extras.length === 0) return null;
            const choices = [
              { code: preset.hsn || "3004", gst: preset.defaultGst ?? 12, label: "Primary" },
              ...extras,
            ];
            return (
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                <span className="text-[10px] font-medium text-gray-500">Quick HSN:</span>
                {choices.map((ch) => (
                  <button
                    key={ch.code}
                    type="button"
                    onClick={() => {
                      setCustomHsnMode(false);
                      setHsnLabel("");
                      setP((prev) => ({ ...prev, hsn: ch.code, gstRate: ch.gst }));
                    }}
                    className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
                      String(p.hsn) === String(ch.code)
                        ? "border-forest bg-forest text-white"
                        : "border-emerald-200 bg-mint-bubble text-forest hover:bg-mint-soft"
                    }`}
                    title={ch.label || ch.code}
                  >
                    {ch.code} ({ch.gst}%){ch.label ? ` · ${ch.label}` : ""}
                  </button>
                ))}
              </div>
            );
          })()}
        </div>

        <label className="space-y-1.5 font-semibold text-gray-800">
          Manufacturer
          <input maxLength={120} value={p.manufacturer || ""} onChange={(e) => setP({ ...p, manufacturer: e.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
        </label>
        <label className="space-y-1.5 font-semibold text-gray-800">
          Pack Size
          <input maxLength={60} placeholder="Strip of 10 Tablets" value={p.packSize || ""} onChange={(e) => setP({ ...p, packSize: e.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
        </label>
        <label className="space-y-1.5 font-semibold text-gray-800">
          Country of Origin *
          <input required maxLength={60} value={p.countryOfOrigin || "India"} onChange={(e) => setP({ ...p, countryOfOrigin: e.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
        </label>

        <label className="space-y-1.5 font-semibold text-gray-800">
          MRP (₹ incl. GST) *
          <input required type="number" min="0" step="0.01" value={p.mrp} onChange={(e) => setP({ ...p, mrp: e.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
        </label>
        <label className="space-y-1.5 font-semibold text-gray-800">
          Selling Price (₹ ≤ MRP) *
          <input required type="number" min="0" step="0.01" value={p.price} onChange={(e) => setP({ ...p, price: e.target.value })} className={`w-full rounded-lg border px-3 py-2 text-sm font-normal tabular-nums ${priceAboveMrp ? "border-red-500 bg-red-50" : "border-gray-200"}`} />
          {Number(p.mrp) > 0 && (
            <span className="flex flex-wrap gap-1 pt-0.5 font-normal">
              {[0, 5, 10, 15].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() =>
                    setP((prev) => ({
                      ...prev,
                      price: String(Math.round(Number(prev.mrp) * (1 - pct / 100) * 100) / 100),
                    }))
                  }
                  className="rounded border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-[10px] font-semibold text-gray-700 hover:border-forest hover:text-forest"
                >
                  {pct === 0 ? "MRP" : `-${pct}%`}
                </button>
              ))}
            </span>
          )}
        </label>
        <label className="space-y-1.5 font-semibold text-gray-800">
          Purchase Rate (₹ ex-GST)
          <input type="number" min="0" step="0.01" value={p.purchasePrice ?? ""} onChange={(e) => setP({ ...p, purchasePrice: e.target.value })} placeholder="Taxable cost before GST" className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal tabular-nums" />
        </label>

        <div className="space-y-1.5 font-semibold text-gray-800">
          <span>Supplier / Agent (Optional)</span>
          <SearchableSelect
            options={agentOptions}
            value={p.agentId || ""}
            onChange={(val) => setP({ ...p, agentId: val })}
            placeholder="— None / Direct —"
            searchPlaceholder="Search agent, company, GSTIN..."
          />
          <span className="block text-[11px] font-normal text-gray-500">
            Need a new supplier? <Link href="/admin/agents/new" className="text-forest underline">Add Agent</Link>
          </span>
        </div>

        <div className="space-y-1.5 font-semibold text-gray-800">
          <span>Drug Schedule *</span>
          <SearchableSelect
            options={scheduleOptions}
            value={p.schedule || "OTC"}
            onChange={(val) => setP({ ...p, schedule: val || "OTC" })}
            placeholder="Select schedule..."
            searchPlaceholder="Search OTC, H, H1, X..."
            clearable={false}
          />
        </div>
        <label className="space-y-1.5 font-semibold text-gray-800">
          Stock Quantity *
          <input required type="number" min="0" step="1" value={p.stock} onChange={(e) => setP({ ...p, stock: e.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
        </label>

        <label className="space-y-1.5 font-semibold text-gray-800">
          Batch No. (Rule 65)
          <input maxLength={40} value={p.batchNo || ""} onChange={(e) => setP({ ...p, batchNo: e.target.value.toUpperCase() })} placeholder="AB2601" className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal uppercase" />
        </label>
        <label className="space-y-1.5 font-semibold text-gray-800">
          Expiry Date (YYYY-MM)
          <input pattern="(\d{4}-(0[1-9]|1[0-2]))?" placeholder="2028-06" value={p.expiryDate || ""} onChange={(e) => setP({ ...p, expiryDate: e.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
        </label>
        <label className="space-y-1.5 font-semibold text-gray-800">
          Low-Stock Alert Threshold
          <input type="number" min="0" value={p.lowStockAt ?? 10} onChange={(e) => setP({ ...p, lowStockAt: e.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
        </label>

        {/* Loose Tablet / Strip Selling Settings */}
        <div className="space-y-3 rounded-xl border border-emerald-200 bg-mint-soft/45 p-4 sm:col-span-2 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-forest">
                Strip &amp; Loose Tablet Selling (Counter POS)
              </div>
              <p className="text-[11px] font-normal text-gray-600">
                Enable this for strips of 10 or 15 tablets/capsules so you can sell either full strips or 1–2 loose units at the counter.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-forest ring-1 ring-emerald-200">
              <input
                type="checkbox"
                checked={Boolean(p.allowLooseSale)}
                onChange={(e) =>
                  setP((prev) => ({
                    ...prev,
                    allowLooseSale: e.target.checked,
                    unitsPerPack:
                      e.target.checked && Number(prev.unitsPerPack || 1) < 2
                        ? 10
                        : prev.unitsPerPack,
                  }))
                }
                className="h-4 w-4 accent-forest"
              />
              Allow Loose Sale
            </label>
          </div>

          {p.allowLooseSale && (
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="space-y-1 font-semibold text-gray-800">
                Units per Pack / Strip *
                <input
                  type="number"
                  min="2"
                  max="1000"
                  step="1"
                  value={p.unitsPerPack ?? 10}
                  onChange={(e) => setP({ ...p, unitsPerPack: e.target.value })}
                  placeholder="e.g. 10 or 15"
                  className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-bold tabular-nums focus:border-forest"
                />
              </label>

              <label className="space-y-1 font-semibold text-gray-800">
                Single Unit Name
                <select
                  value={p.unitLabel || "Tablet"}
                  onChange={(e) => setP({ ...p, unitLabel: e.target.value })}
                  className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal focus:border-forest"
                >
                  {["Tablet", "Capsule", "Piece", "Sachet", "Ampoule", "Vial", "ML", "Unit"].map(
                    (u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    )
                  )}
                </select>
              </label>

              <label className="space-y-1 font-semibold text-gray-800">
                Opened Loose Units Left
                <input
                  type="number"
                  min="0"
                  max={Math.max(0, Number(p.unitsPerPack || 1) - 1)}
                  step="1"
                  value={p.looseUnits ?? 0}
                  onChange={(e) => setP({ ...p, looseUnits: e.target.value })}
                  className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal tabular-nums focus:border-forest"
                />
              </label>

              {Number(p.price) > 0 && Number(p.unitsPerPack) > 1 && (
                <div className="rounded-lg bg-white px-3 py-2 text-[11px] font-medium text-gray-700 ring-1 ring-emerald-200 sm:col-span-3 tabular-nums">
                  Per-unit Counter Rate:{" "}
                  <strong className="text-forest">
                    ₹{(Number(p.price) / Number(p.unitsPerPack)).toFixed(2)} / {p.unitLabel || "Tablet"}
                  </strong>
                  {Number(p.mrp) > 0 && (
                    <span className="ml-2 text-gray-500">
                      (MRP ₹{(Number(p.mrp) / Number(p.unitsPerPack)).toFixed(2)} / {p.unitLabel || "Tablet"})
                    </span>
                  )}
                  <span className="ml-3 text-gray-500">
                    · Total stock:{" "}
                    <strong className="text-gray-900">
                      {Math.max(0, Number(p.stock || 0)) * Number(p.unitsPerPack) +
                        Math.max(0, Number(p.looseUnits || 0))}{" "}
                      {p.unitLabel || "Tablet"}(s)
                    </strong>
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {(() => {
          const preset = catRecords.find((c) => c.name === p.category);
          const activeExtras = (Array.isArray(preset?.extraHsn) ? preset.extraHsn : []).filter(
            (ex) => ex?.code && ex.active !== false
          );
          const hsnChoices = preset
            ? [
                { code: preset.hsn || "3004", gst: preset.defaultGst ?? 12, label: "Primary Default" },
                ...activeExtras,
              ]
            : [{ code: "3004", gst: 12, label: "Default" }];
          const selectVal = customHsnMode
            ? "__custom__"
            : hsnChoices.some((ch) => String(ch.code).toUpperCase() === String(p.hsn || "").toUpperCase())
              ? String(p.hsn).toUpperCase()
              : "__custom__";
          return (
            <div className="space-y-1.5 font-semibold text-gray-800">
              <div className="flex items-center justify-between">
                <span>HSN Code *</span>
                <Link href="/admin/hsn" className="text-[10.5px] font-semibold text-forest hover:underline">
                  Manage HSN
                </Link>
              </div>
              <select
                value={
                  hsnChoices.some((ch) => String(ch.code).toUpperCase() === String(p.hsn || "").toUpperCase())
                    ? String(p.hsn).toUpperCase()
                    : p.hsn || "3004"
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "__custom__") {
                    setHsnModalOpen(true);
                    return;
                  }
                  setCustomHsnMode(false);
                  setHsnLabel("");
                  const chosen = hsnChoices.find((ch) => String(ch.code).toUpperCase() === val);
                  setP((prev) => ({
                    ...prev,
                    hsn: val,
                    ...(chosen ? { gstRate: chosen.gst } : {}),
                  }));
                }}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal focus:border-forest"
              >
                {hsnChoices.map((ch) => (
                  <option key={ch.code} value={String(ch.code).toUpperCase()}>
                    {ch.code} — {ch.gst}% GST{ch.label ? ` (${ch.label})` : ""}
                  </option>
                ))}
                {p.hsn &&
                  !hsnChoices.some((ch) => String(ch.code).toUpperCase() === String(p.hsn).toUpperCase()) && (
                    <option value={String(p.hsn).toUpperCase()}>
                      {String(p.hsn).toUpperCase()} — {p.gstRate ?? 12}% GST (Saved)
                    </option>
                  )}
                <option value="__custom__">+ Add New HSN Code...</option>
              </select>
            </div>
          );
        })()}
        <label className="space-y-1.5 font-semibold text-gray-800">
          GST Rate %
          <input
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={p.gstRate ?? 12}
            onChange={(e) => setP({ ...p, gstRate: e.target.value })}
            placeholder="e.g. 5, 12, 18, 28"
            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal tabular-nums"
          />
          <span className="flex flex-wrap gap-1 pt-0.5 font-normal">
            {GST_RATES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setP({ ...p, gstRate: r })}
                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                  Number(p.gstRate) === r
                    ? "border-forest bg-gold-soft text-forest"
                    : "border-gray-200 bg-gray-50 text-gray-600 hover:border-forest"
                }`}
              >
                {r}%
              </button>
            ))}
          </span>
        </label>
        <label className="space-y-1.5 font-semibold text-gray-800">
          GTIN / Barcode (Optional H2)
          <input maxLength={32} value={p.gtin || ""} onChange={(e) => setP({ ...p, gtin: e.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
        </label>

        {hospitalMode && (
          <>
            <label className="space-y-1.5 font-semibold text-gray-800">
              PTR (Price to Retailer ₹)
              <input type="number" min="0" step="0.01" value={p.ptr ?? ""} onChange={(e) => setP({ ...p, ptr: e.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
            </label>
            <label className="space-y-1.5 font-semibold text-gray-800">
              PTC (Price to Consumer ₹)
              <input type="number" min="0" step="0.01" value={p.ptc ?? ""} onChange={(e) => setP({ ...p, ptc: e.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
            </label>
          </>
        )}

        <label className="space-y-1.5 font-semibold text-gray-800 sm:col-span-2 lg:col-span-3">
          Storage Instructions / Safety Note
          <input maxLength={240} value={p.storageInfo || ""} onChange={(e) => setP({ ...p, storageInfo: e.target.value })} placeholder="Store below 30°C in a cool, dry place." className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
        </label>

        <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
          <div className="font-semibold text-gray-800">Product Image (Optional)</div>
          <div className="flex flex-wrap items-center gap-3">
            <input value={p.imageUrl || ""} onChange={(e) => setP({ ...p, imageUrl: e.target.value })} placeholder="https://... or upload" className="min-w-[200px] flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gray-300 bg-gray-50 px-3.5 py-2 text-xs font-semibold text-gray-800 hover:bg-gray-100">
              <Upload className="h-3.5 w-3.5" /> {uploading ? "Uploading..." : "Upload Photo"}
              <input type="file" accept=".jpg,.jpeg,.png,.webp" className="hidden" onChange={handleImageUpload} />
            </label>
          </div>
        </div>
      </div>

      {/* Live Pharmacy GST & Margin Calculator */}
      {margin.hasData && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-950">
              <Calculator className="h-4 w-4 text-forest" /> Live GST &amp; Margin Breakdown (Per Unit · {p.gstRate ?? 12}% GST)
            </div>
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${margin.profitPerUnit >= 0 ? "bg-emerald-100 text-emerald-900" : "bg-red-100 text-red-800"}`}>
              True Margin: {margin.marginPct}% ({formatINR(margin.profitPerUnit)})
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-[11px] tabular-nums sm:grid-cols-3 lg:grid-cols-6">
            <div><div className="text-gray-500">Buy (ex-GST)</div><div className="font-bold text-gray-900">{formatINR(margin.effExGstCost)}</div></div>
            <div><div className="text-gray-500">Landing (incl. GST)</div><div className="font-bold text-gray-900">{formatINR(margin.effLandingCost)}</div></div>
            <div><div className="text-gray-500">Input ITC</div><div className="font-semibold text-emerald-800">{formatINR(margin.inputItcPerUnit)}</div></div>
            <div><div className="text-gray-500">Sell (ex-GST)</div><div className="font-bold text-gray-900">{formatINR(margin.exGstSell)}</div></div>
            <div><div className="text-gray-500">Output / Net GST</div><div className="font-semibold text-gray-800">{formatINR(margin.outputGstPerUnit)} / <span className="text-amber-800">{formatINR(margin.netGstPerUnit)}</span></div></div>
            <div><div className="text-gray-500">Markup on Cost</div><div className="font-bold text-gray-900">{margin.markupPct}%</div></div>
          </div>
        </div>
      )}

      <label className="inline-flex items-center gap-2 font-semibold text-gray-800">
        <input type="checkbox" checked={p.active !== false} onChange={(e) => setP({ ...p, active: e.target.checked })} className="h-4 w-4 accent-forest" />
        Visible on Storefront &amp; Public Stock List
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
        <Link href="/admin/products" className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">
          <ArrowLeft className="h-4 w-4" /> Back to Products
        </Link>
        <button type="submit" disabled={busy || priceAboveMrp} className="inline-flex items-center gap-2 rounded-lg bg-forest px-6 py-2.5 text-sm font-semibold text-white hover:bg-forest-light disabled:opacity-50">
          <Save className="h-4 w-4" /> {busy ? "Saving..." : productId ? "Update Product" : "Save Product"}
        </button>
      </div>
    </form>

    <AddHsnModal
      open={hsnModalOpen}
      categoryRecord={catRecords.find((c) => c.name === p.category) || null}
      initialGst={p.gstRate ?? 12}
      onClose={() => setHsnModalOpen(false)}
      onAdded={({ code, gst, label, updatedCategory }) => {
        if (updatedCategory?._id) {
          setCatRecords((prev) =>
            prev.map((c) => (c._id === updatedCategory._id ? updatedCategory : c))
          );
        }
        setCustomHsnMode(false);
        setHsnLabel(label || "");
        setP((prev) => ({ ...prev, hsn: code, gstRate: gst }));
      }}
    />
    </>
  );
}
