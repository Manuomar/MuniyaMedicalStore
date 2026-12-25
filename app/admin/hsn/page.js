"use client";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Hash,
  Tags,
  Package,
  Percent,
  Pencil,
  Save,
  X,
  Plus,
  Ban,
  Star,
  CheckCircle2,
  AlertTriangle,
  Info,
} from "lucide-react";
import AdminShell from "../../components/admin/AdminShell";
import AdminSearchBar from "../../components/admin/AdminSearchBar";
import { GST_RATES, SCHEDULE_CODES } from "../../../lib/constants";

const COMMON_HSN_GUIDE = [
  { code: "3004", gst: 12, label: "Allopathic & general medicines" },
  { code: "3002", gst: 5, label: "Vaccines, insulin & serums" },
  { code: "3005", gst: 12, label: "First aid, bandages & gauze" },
  { code: "2106", gst: 18, label: "Vitamins & food supplements" },
  { code: "3304", gst: 18, label: "Skin care & cosmetics" },
  { code: "1901", gst: 12, label: "Baby food & infant milk" },
  { code: "9619", gst: 12, label: "Baby diapers & sanitary pads" },
  { code: "9018", gst: 12, label: "Medical instruments & devices" },
];

export default function AdminHsnPage() {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [q, setQ] = useState("");
  const [editingId, setEditingId] = useState("");
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  const load = useCallback(async () => {
    const [cRes, pRes] = await Promise.all([
      fetch("/api/admin/categories"),
      fetch("/api/admin/products"),
    ]);
    if (cRes.status === 401) return (location.href = "/admin/login");
    const [cData, pData] = await Promise.all([cRes.json(), pRes.json()]);
    if (Array.isArray(cData)) setCategories(cData);
    if (Array.isArray(pData)) setProducts(pData);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const prodCountByCat = useMemo(() => {
    const m = new Map();
    for (const p of products) {
      const k = String(p.category || "").trim().toLowerCase();
      m.set(k, (m.get(k) || 0) + 1);
    }
    return m;
  }, [products]);

  const stats = useMemo(() => {
    const activeCats = categories.filter((c) => c.active !== false);
    const uniqueHsn = new Set();
    const uniqueGst = new Set();
    let totalMappings = 0;
    for (const c of activeCats) {
      uniqueHsn.add(String(c.hsn || "3004").trim().toUpperCase());
      uniqueGst.add(Number(c.defaultGst ?? 12));
      totalMappings += 1;
      for (const ex of Array.isArray(c.extraHsn) ? c.extraHsn : []) {
        if (ex?.code && ex.active !== false) {
          uniqueHsn.add(String(ex.code).trim().toUpperCase());
          uniqueGst.add(Number(ex.gst ?? 12));
          totalMappings += 1;
        }
      }
    }
    return {
      uniqueHsn: uniqueHsn.size,
      totalCats: activeCats.length,
      totalMappings,
      gstSlabs: uniqueGst.size,
    };
  }, [categories]);

  const groupedByHsn = useMemo(() => {
    const map = new Map();
    for (const c of categories.filter((x) => x.active !== false)) {
      const codes = new Set([String(c.hsn || "3004").trim().toUpperCase()]);
      for (const ex of Array.isArray(c.extraHsn) ? c.extraHsn : []) {
        if (ex?.code && ex.active !== false) codes.add(String(ex.code).trim().toUpperCase());
      }
      for (const code of codes) {
        if (!map.has(code)) map.set(code, 0);
        map.set(code, map.get(code) + 1);
      }
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [categories]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = categories.filter((c) => {
      if (!s) return true;
      const extras = (Array.isArray(c.extraHsn) ? c.extraHsn : [])
        .map((e) => `${e.code} ${e.gst} ${e.label}`)
        .join(" ");
      return `${c.name} ${c.hsn || ""} ${c.defaultGst ?? ""} ${extras}`
        .toLowerCase()
        .includes(s);
    });
    return [...list].sort(
      (a, b) =>
        Number(a.active === false) - Number(b.active === false) ||
        String(a.hsn || "3004").localeCompare(String(b.hsn || "3004")) ||
        a.name.localeCompare(b.name)
    );
  }, [categories, q]);

  function startEdit(cat) {
    setMsg({ type: "", text: "" });
    setEditingId(cat._id);
    setDraft({
      hsn: cat.hsn || "3004",
      defaultGst: cat.defaultGst ?? 12,
      defaultSchedule: cat.defaultSchedule || "OTC",
      extraHsn: (Array.isArray(cat.extraHsn) ? cat.extraHsn : []).map((e) => ({
        code: e.code || "",
        gst: e.gst ?? 12,
        label: e.label || "",
        active: e.active !== false,
      })),
      applyToProducts: false,
    });
  }

  function cancelEdit() {
    setEditingId("");
    setDraft(null);
    setMsg({ type: "", text: "" });
  }

  function addExtraRow() {
    setDraft((prev) => ({
      ...prev,
      extraHsn: [...prev.extraHsn, { code: "", gst: 12, label: "", active: true }],
    }));
  }

  function toggleExtraActive(idx) {
    setDraft((prev) => ({
      ...prev,
      extraHsn: prev.extraHsn.map((item, i) =>
        i === idx ? { ...item, active: item.active === false } : item
      ),
    }));
  }

  function updateExtraRow(idx, patch) {
    setDraft((prev) => ({
      ...prev,
      extraHsn: prev.extraHsn.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  }

  function removeExtraRow(idx) {
    setDraft((prev) => ({
      ...prev,
      extraHsn: prev.extraHsn.filter((_, i) => i !== idx),
    }));
  }

  function makePrimary(idx) {
    setDraft((prev) => {
      const target = prev.extraHsn[idx];
      if (!target || !target.code) return prev;
      const oldPrimary = { code: prev.hsn, gst: prev.defaultGst, label: "" };
      const nextExtras = prev.extraHsn.filter((_, i) => i !== idx);
      nextExtras.push(oldPrimary);
      return {
        ...prev,
        hsn: target.code,
        defaultGst: target.gst,
        extraHsn: nextExtras,
      };
    });
  }

  async function saveEdit(cat) {
    if (!draft) return;
    const primaryCode = String(draft.hsn || "").replace(/[^0-9A-Za-z]/g, "").toUpperCase();
    if (primaryCode.length < 4) {
      setMsg({ type: "error", text: "Primary HSN code must be at least 4 characters." });
      return;
    }
    const primaryGst = Number(draft.defaultGst);
    if (!Number.isFinite(primaryGst) || primaryGst < 0 || primaryGst > 100) {
      setMsg({ type: "error", text: "Primary GST % must be between 0 and 100." });
      return;
    }

    const seen = new Set([primaryCode]);
    const cleanExtras = [];
    for (const ex of draft.extraHsn) {
      const code = String(ex.code || "").replace(/[^0-9A-Za-z]/g, "").toUpperCase();
      if (!code) continue; // ignore blank extra rows
      if (code.length < 4) {
        setMsg({ type: "error", text: `Additional HSN "${code}" must be at least 4 characters.` });
        return;
      }
      if (seen.has(code)) {
        setMsg({ type: "error", text: `Duplicate HSN code "${code}" inside "${cat.name}".` });
        return;
      }
      seen.add(code);
      const gst = Number(ex.gst);
      if (!Number.isFinite(gst) || gst < 0 || gst > 100) {
        setMsg({ type: "error", text: `GST % for HSN "${code}" must be between 0 and 100.` });
        return;
      }
      cleanExtras.push({
        code,
        gst: Math.round(gst * 100) / 100,
        label: String(ex.label || "").trim().slice(0, 60),
        active: ex.active !== false,
      });
    }

    setSaving(true);
    setMsg({ type: "", text: "" });
    try {
      const r = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          _id: cat._id,
          name: cat.name,
          description: cat.description || "",
          parentId: cat.parentId || "",
          hsn: primaryCode,
          defaultGst: Math.round(primaryGst * 100) / 100,
          defaultSchedule: draft.defaultSchedule,
          defaultLowStock: cat.defaultLowStock ?? 10,
          defaultPackUnit: cat.defaultPackUnit || "",
          defaultCountry: cat.defaultCountry || "India",
          extraHsn: cleanExtras,
          applyToProducts: Boolean(draft.applyToProducts),
          active: cat.active !== false,
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMsg({ type: "error", text: j.error || "Could not update HSN codes." });
      } else {
        const extraTxt = j.updatedProducts
          ? ` Also updated ${j.updatedProducts} existing product(s).`
          : "";
        setMsg({
          type: "success",
          text: `Saved "${cat.name}" → Primary HSN ${primaryCode} (${primaryGst}% GST)${
            cleanExtras.length ? ` + ${cleanExtras.length} extra HSN` : ""
          }.${extraTxt}`,
        });
        setEditingId("");
        setDraft(null);
        await load();
      }
    } catch {
      setMsg({ type: "error", text: "Network error. Please try again." });
    }
    setSaving(false);
  }

  return (
    <AdminShell
      title="HSN & GST Codes"
      subtitle="Read-only by default to prevent accidental edits. Click Edit on any category to change primary GST/HSN or add multiple HSN codes."
      actions={
        <Link
          href="/admin/categories"
          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-4 py-2 text-xs font-semibold text-forest hover:bg-mint-soft"
        >
          <Tags className="h-3.5 w-3.5" /> Manage Categories
        </Link>
      }
    >
      {msg.text && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium ${
            msg.type === "error"
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          {msg.type === "error" ? (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{msg.text}</span>
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-gray-500">
            <Hash className="h-3.5 w-3.5 text-forest" /> Unique HSN Codes
          </div>
          <div className="mt-1 text-2xl font-extrabold text-gray-900 tabular-nums">{stats.uniqueHsn}</div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800">
            <Tags className="h-3.5 w-3.5" /> Mapped Categories
          </div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-950 tabular-nums">{stats.totalCats}</div>
        </div>
        <div className="rounded-2xl border border-sky-200 bg-sky-50/40 p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-800">
            <Percent className="h-3.5 w-3.5" /> Active GST Slabs
          </div>
          <div className="mt-1 text-2xl font-extrabold text-sky-950 tabular-nums">{stats.gstSlabs}</div>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-gray-500">
            <Package className="h-3.5 w-3.5 text-forest" /> Total HSN Mappings
          </div>
          <div className="mt-1 text-2xl font-extrabold text-gray-900 tabular-nums">{stats.totalMappings}</div>
        </div>
      </div>

      {/* Grouped HSN Summary Chips */}
      {groupedByHsn.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-gray-200 bg-white p-3.5">
          <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-gray-400">
            Active HSNs:
          </span>
          {groupedByHsn.map(([code, count]) => (
            <button
              key={code}
              type="button"
              onClick={() => setQ(q === code ? "" : code)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                q === code
                  ? "border-forest bg-forest text-white"
                  : "border-emerald-200 bg-mint-bubble text-forest hover:bg-mint-soft"
              }`}
            >
              <span className="font-mono font-bold">{code}</span>
              <span className="opacity-75">({count})</span>
            </button>
          ))}
        </div>
      )}

      {/* Search */}
      <AdminSearchBar
        value={q}
        onSearch={setQ}
        placeholder="Search by HSN code, label, category name, or GST %..."
        className="max-w-md"
      />

      {/* Safe Read-Only Table with Explicit Edit Mode */}
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-left text-xs">
            <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
              <tr>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Primary HSN &amp; GST</th>
                <th className="px-4 py-3">Additional HSN Codes</th>
                <th className="px-4 py-3">Schedule</th>
                <th className="px-4 py-3 text-center">Products</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {!filtered.length ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                    No matching HSN entries found.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const isEditing = editingId === c._id && draft;
                  const count = prodCountByCat.get(c.name.toLowerCase()) || 0;
                  const extras = Array.isArray(c.extraHsn) ? c.extraHsn : [];
                  return (
                    <Fragment key={c._id}>
                      <tr className={`${c.active === false ? "opacity-60" : ""} ${isEditing ? "bg-mint-soft/50" : "hover:bg-gray-50"}`}>
                        <td className="px-4 py-3.5">
                          <Link
                            href={`/admin/categories/${c._id}`}
                            className="font-semibold text-gray-900 hover:text-forest hover:underline"
                          >
                            {c.name}
                          </Link>
                          {c.active === false && (
                            <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-500">
                              Disabled
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="inline-flex items-center gap-1.5">
                            <span className="rounded-md border border-emerald-200 bg-mint-bubble px-2.5 py-1 font-mono text-xs font-extrabold text-forest">
                              {c.hsn || "3004"}
                            </span>
                            <span className="rounded-md bg-sky-50 px-2 py-1 text-[11px] font-bold text-sky-800 tabular-nums">
                              {c.defaultGst ?? 12}% GST
                            </span>
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          {extras.length === 0 ? (
                            <span className="text-[11px] text-gray-400">None (Single HSN)</span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {extras.map((ex, i) => {
                                const off = ex.active === false;
                                return (
                                  <span
                                    key={`${ex.code}-${i}`}
                                    title={off ? `${ex.label || ex.code} (Disabled)` : ex.label || `Additional HSN ${ex.code}`}
                                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${
                                      off
                                        ? "border-gray-200 bg-gray-100 text-gray-400 line-through"
                                        : "border-gray-200 bg-white text-gray-700"
                                    }`}
                                  >
                                    <span className={`font-mono font-bold ${off ? "" : "text-gray-900"}`}>{ex.code}</span>
                                    <span className={off ? "" : "text-sky-700 tabular-nums"}>{ex.gst}%</span>
                                    {ex.label && (
                                      <span className="max-w-[110px] truncate text-gray-500">
                                        · {ex.label}
                                      </span>
                                    )}
                                    {off && <span className="no-underline text-[9px] font-bold uppercase text-gray-500">(Off)</span>}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          <span className="rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-700">
                            {c.defaultSchedule || "OTC"}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 text-center font-semibold text-gray-700 tabular-nums">
                          {count}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 text-right">
                          {isEditing ? (
                            <button
                              type="button"
                              onClick={cancelEdit}
                              className="inline-flex items-center gap-1 rounded-full border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-100"
                            >
                              <X className="h-3.5 w-3.5" /> Close
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => startEdit(c)}
                              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-forest transition hover:bg-forest hover:text-white"
                            >
                              <Pencil className="h-3 w-3" /> Edit
                            </button>
                          )}
                        </td>
                      </tr>

                      {/* Expanded Locked Inline Editor (only for the selected row!) */}
                      {isEditing && (
                        <tr className="bg-mint-soft/30">
                          <td colSpan={6} className="p-4 sm:p-5">
                            <div className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm">
                              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2.5">
                                <div>
                                  <div className="text-[10px] font-bold uppercase tracking-wider text-forest">
                                    Editing HSN &amp; GST Rules
                                  </div>
                                  <h3 className="text-sm font-extrabold text-gray-900">{c.name}</h3>
                                </div>
                                <span className="text-[11px] text-gray-500">
                                  Only one category can be edited at a time for safety.
                                </span>
                              </div>

                              {/* Primary Default */}
                              <div className="grid gap-3 sm:grid-cols-3">
                                <label className="space-y-1 font-semibold text-gray-800">
                                  <span className="inline-flex items-center gap-1">
                                    <Star className="h-3 w-3 text-amber-500" /> Primary HSN Code *
                                  </span>
                                  <input
                                    maxLength={12}
                                    value={draft.hsn}
                                    onChange={(e) =>
                                      setDraft({
                                        ...draft,
                                        hsn: e.target.value.replace(/[^0-9A-Za-z]/g, "").toUpperCase(),
                                      })
                                    }
                                    className="w-full rounded-xl border border-gray-200 px-3 py-2 font-mono text-sm font-bold text-forest focus:border-forest"
                                  />
                                </label>

                                <div className="space-y-1">
                                  <label className="block font-semibold text-gray-800">
                                    Primary GST % *
                                    <input
                                      type="number"
                                      min="0"
                                      max="100"
                                      step="0.01"
                                      value={draft.defaultGst}
                                      onChange={(e) =>
                                        setDraft({ ...draft, defaultGst: e.target.value })
                                      }
                                      className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm font-bold tabular-nums focus:border-forest"
                                    />
                                  </label>
                                  <div className="flex flex-wrap gap-1">
                                    {GST_RATES.map((rate) => (
                                      <button
                                        key={rate}
                                        type="button"
                                        onClick={() => setDraft({ ...draft, defaultGst: rate })}
                                        className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                                          Number(draft.defaultGst) === rate
                                            ? "border-forest bg-forest text-white"
                                            : "border-gray-200 bg-white text-gray-600 hover:border-forest/40"
                                        }`}
                                      >
                                        {rate}%
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                <label className="space-y-1 font-semibold text-gray-800">
                                  Default Schedule
                                  <select
                                    value={draft.defaultSchedule}
                                    onChange={(e) =>
                                      setDraft({ ...draft, defaultSchedule: e.target.value })
                                    }
                                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-normal focus:border-forest"
                                  >
                                    {SCHEDULE_CODES.map((code) => (
                                      <option key={code} value={code}>
                                        {code === "OTC" ? "OTC (No Prescription)" : `Schedule ${code}`}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              </div>

                              {/* Additional Multiple HSN Codes */}
                              <div className="space-y-2.5 rounded-xl border border-gray-200 bg-gray-50/70 p-3.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <div className="text-xs font-bold text-gray-900">
                                      Additional HSN Codes (Optional — for mixed categories)
                                    </div>
                                    <div className="text-[11px] text-gray-500">
                                      e.g. Baby Care has 1901 (Food), 9619 (Diapers), 3304 (Lotion). Shown as quick-select chips in Product &amp; Purchase forms.
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={addExtraRow}
                                    className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-forest ring-1 ring-emerald-200 hover:bg-mint-soft"
                                  >
                                    <Plus className="h-3.5 w-3.5" /> Add Another HSN
                                  </button>
                                </div>

                                {draft.extraHsn.length === 0 ? (
                                  <p className="py-2 text-[11px] text-gray-400">
                                    No additional HSN codes added yet.
                                  </p>
                                ) : (
                                  <div className="space-y-2">
                                    {draft.extraHsn.map((ex, idx) => (
                                      <div
                                        key={idx}
                                        className="grid items-center gap-2 rounded-xl border border-gray-200 bg-white p-2.5 sm:grid-cols-12"
                                      >
                                        <input
                                          maxLength={12}
                                          value={ex.code}
                                          onChange={(e) =>
                                            updateExtraRow(idx, {
                                              code: e.target.value
                                                .replace(/[^0-9A-Za-z]/g, "")
                                                .toUpperCase(),
                                            })
                                          }
                                          placeholder="HSN (e.g. 9619)"
                                          className="rounded-lg border border-gray-200 px-2.5 py-1.5 font-mono text-xs font-bold sm:col-span-3"
                                        />
                                        <input
                                          type="number"
                                          min="0"
                                          max="100"
                                          step="0.01"
                                          value={ex.gst}
                                          onChange={(e) =>
                                            updateExtraRow(idx, { gst: e.target.value })
                                          }
                                          placeholder="GST %"
                                          className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-bold tabular-nums sm:col-span-2"
                                        />
                                        <input
                                          maxLength={60}
                                          value={ex.label}
                                          onChange={(e) =>
                                            updateExtraRow(idx, { label: e.target.value })
                                          }
                                          placeholder="Label (e.g. Baby Diapers, Insulin)"
                                          className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs sm:col-span-4"
                                        />
                                        <div className="flex items-center justify-end gap-1.5 sm:col-span-3">
                                          <button
                                            type="button"
                                            onClick={() => makePrimary(idx)}
                                            title="Make this the Primary Default HSN"
                                            className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[10.5px] font-semibold text-amber-800 hover:bg-amber-100"
                                          >
                                            Make Primary
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => toggleExtraActive(idx)}
                                            title={ex.active === false ? "Enable HSN" : "Disable HSN"}
                                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-semibold ${
                                              ex.active === false
                                                ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                                : "border-gray-300 bg-gray-100 text-gray-700 hover:bg-gray-200"
                                            }`}
                                          >
                                            {ex.active === false ? (
                                              <>
                                                <CheckCircle2 className="h-3 w-3" /> Enable
                                              </>
                                            ) : (
                                              <>
                                                <Ban className="h-3 w-3" /> Disable
                                              </>
                                            )}
                                          </button>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Optional Cascade Checkbox */}
                              {count > 0 && (
                                <label className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-950">
                                  <input
                                    type="checkbox"
                                    checked={draft.applyToProducts}
                                    onChange={(e) =>
                                      setDraft({ ...draft, applyToProducts: e.target.checked })
                                    }
                                    className="mt-0.5 h-4 w-4 accent-forest"
                                  />
                                  <span>
                                    <strong>Also update {count} existing product(s)</strong> in{" "}
                                    <strong>{c.name}</strong> with Primary HSN{" "}
                                    <span className="font-mono font-bold">{draft.hsn}</span> and{" "}
                                    <strong>{draft.defaultGst}% GST</strong>.{" "}
                                    <span className="text-amber-800">
                                      (Leave unchecked to apply only to new products &amp; bills.)
                                    </span>
                                  </span>
                                </label>
                              )}

                              {/* Footer Actions */}
                              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 pt-3">
                                <button
                                  type="button"
                                  onClick={cancelEdit}
                                  className="rounded-full border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => saveEdit(c)}
                                  className="inline-flex items-center gap-1.5 rounded-full bg-forest px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-forest-light disabled:opacity-50"
                                >
                                  <Save className="h-3.5 w-3.5" />
                                  {saving ? "Saving..." : "Save Changes"}
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reference Guide */}
      <div className="rounded-2xl border border-emerald-100 bg-mint-bubble/70 p-4">
        <div className="flex items-center gap-1.5 text-xs font-bold text-forest">
          <Info className="h-4 w-4" /> Common Indian Pharmacy HSN Codes (Reference)
        </div>
        <div className="mt-2.5 grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
          {COMMON_HSN_GUIDE.map((h) => (
            <div key={h.code} className="rounded-xl border border-emerald-100 bg-white px-3 py-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-extrabold text-forest">{h.code}</span>
                <span className="rounded bg-mint-soft px-1.5 py-0.5 text-[10px] font-bold text-forest">
                  {h.gst}% GST
                </span>
              </div>
              <div className="mt-0.5 text-[11px] text-gray-600">{h.label}</div>
            </div>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
