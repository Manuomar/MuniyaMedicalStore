"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Save, AlertTriangle, FolderTree, Receipt } from "lucide-react";
import { GST_RATES, SCHEDULE_CODES } from "../../../lib/constants";

const COMMON_HSN = [
  { code: "3004", label: "Medicines / Formulations" },
  { code: "3002", label: "Vaccines / Insulin / Serums" },
  { code: "3005", label: "Bandages / First Aid" },
  { code: "2106", label: "Vitamins / Supplements" },
  { code: "3304", label: "Skin / Cosmetics" },
  { code: "1901", label: "Baby Food / Malt" },
  { code: "9018", label: "Medical Devices" },
];

export default function CategoryForm({ categoryId, initialParentId = "" }) {
  const router = useRouter();
  const [allCategories, setAllCategories] = useState([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [parentId, setParentId] = useState(initialParentId || "");
  const [hsn, setHsn] = useState("3004");
  const [defaultGst, setDefaultGst] = useState(12);
  const [defaultSchedule, setDefaultSchedule] = useState("OTC");
  const [defaultLowStock, setDefaultLowStock] = useState(10);
  const [defaultPackUnit, setDefaultPackUnit] = useState("");
  const [defaultCountry, setDefaultCountry] = useState("India");
  const [active, setActive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/categories").then((r) => (r.ok ? r.json() : [])),
      categoryId
        ? fetch(`/api/admin/category?id=${categoryId}`).then((r) => (r.ok ? r.json() : null))
        : Promise.resolve(null),
    ])
      .then(([list, c]) => {
        if (Array.isArray(list)) setAllCategories(list);
        if (categoryId) {
          if (c) {
            setName(c.name || "");
            setDescription(c.description || "");
            setParentId(c.parentId || "");
            setHsn(c.hsn || "3004");
            setDefaultGst(c.defaultGst ?? 12);
            setDefaultSchedule(c.defaultSchedule || "OTC");
            setDefaultLowStock(c.defaultLowStock ?? 10);
            setDefaultPackUnit(c.defaultPackUnit || "");
            setDefaultCountry(c.defaultCountry || "India");
            setActive(c.active !== false);
          } else {
            setError("Category not found.");
          }
        }
      })
      .finally(() => setLoading(false));
  }, [categoryId]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(categoryId ? { _id: categoryId } : {}),
          name,
          description,
          parentId,
          hsn,
          defaultGst: Number(defaultGst),
          defaultSchedule,
          defaultLowStock: Number(defaultLowStock),
          defaultPackUnit,
          defaultCountry,
          active,
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setError(j.error || "Could not save category.");
      else router.push(categoryId ? `/admin/categories/${categoryId}` : "/admin/categories");
    } catch {
      setError("Network error. Please try again.");
    }
    setBusy(false);
  }

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-2xl rounded-2xl border border-gray-200 bg-white p-8 text-sm text-gray-500">
        Loading category presets...
      </div>
    );
  }

  const parentOptions = allCategories.filter((c) => c._id !== categoryId && c.active !== false);

  return (
    <form
      onSubmit={submit}
      className="mx-auto w-full max-w-2xl space-y-6 rounded-2xl border border-gray-200 bg-white p-6 text-xs shadow-xs"
    >
      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {/* Basic Hierarchy Info */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 border-b border-gray-100 pb-2 text-sm font-bold text-gray-900">
          <FolderTree className="h-4 w-4 text-forest" /> Category &amp; Tree Placement
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5 font-semibold text-gray-800">
            Category Name *
            <input
              required
              minLength={2}
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Surgical Items, Eye Care"
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm font-normal focus:border-forest"
            />
          </label>

          <label className="block space-y-1.5 font-semibold text-gray-800">
            Parent Category (Tree Group)
            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-normal focus:border-forest"
            >
              <option value="">— Top-Level (Root Group) —</option>
              {parentOptions.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} (HSN {c.hsn || "3004"})
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block space-y-1.5 font-semibold text-gray-800">
          Description (Optional)
          <textarea
            rows={2}
            maxLength={180}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short note describing medicines in this category..."
            className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm font-normal focus:border-forest"
          />
        </label>
      </div>

      {/* Default Tax, HSN & Product Presets */}
      <div className="space-y-4 rounded-2xl border border-emerald-100 bg-mint-soft/40 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-forest">
            <Receipt className="h-4 w-4" /> Default Product &amp; GST Presets
          </div>
          <span className="text-[11px] font-medium text-gray-500">
            Auto-fills in new products &amp; purchase bills
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block font-semibold text-gray-800">
              Default HSN Code *
              <input
                required
                maxLength={12}
                value={hsn}
                onChange={(e) => setHsn(e.target.value.replace(/[^0-9A-Za-z]/g, ""))}
                placeholder="3004"
                className="mt-1.5 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 font-mono text-sm font-bold text-gray-900 focus:border-forest"
              />
            </label>
            <div className="flex flex-wrap gap-1">
              {COMMON_HSN.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => setHsn(item.code)}
                  title={item.label}
                  className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
                    hsn === item.code
                      ? "border-forest bg-forest text-white"
                      : "border-gray-200 bg-white text-gray-600 hover:border-forest/40"
                  }`}
                >
                  {item.code}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block font-semibold text-gray-800">
              Default GST % *
              <input
                type="number"
                required
                min="0"
                max="100"
                step="0.01"
                value={defaultGst}
                onChange={(e) => setDefaultGst(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-bold text-gray-900 tabular-nums focus:border-forest"
              />
            </label>
            <div className="flex flex-wrap gap-1">
              {GST_RATES.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setDefaultGst(rate)}
                  className={`rounded-md border px-2.5 py-0.5 text-[10px] font-bold transition ${
                    Number(defaultGst) === rate
                      ? "border-forest bg-forest text-white"
                      : "border-gray-200 bg-white text-gray-600 hover:border-forest/40"
                  }`}
                >
                  {rate}%
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1.5 font-semibold text-gray-800">
            Default Drug Schedule
            <select
              value={defaultSchedule}
              onChange={(e) => setDefaultSchedule(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-normal focus:border-forest"
            >
              {SCHEDULE_CODES.map((code) => (
                <option key={code} value={code}>
                  {code === "OTC" ? "OTC (No Prescription)" : `Schedule ${code}`}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5 font-semibold text-gray-800">
            Default Low-Stock Alert Qty
            <input
              type="number"
              min="0"
              step="1"
              value={defaultLowStock}
              onChange={(e) => setDefaultLowStock(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-normal tabular-nums focus:border-forest"
            />
          </label>

          <label className="block space-y-1.5 font-semibold text-gray-800">
            Default Pack Size (Optional)
            <input
              maxLength={60}
              value={defaultPackUnit}
              onChange={(e) => setDefaultPackUnit(e.target.value)}
              placeholder="e.g. Strip of 10, Bottle 100ml"
              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-normal focus:border-forest"
            />
          </label>

          <label className="block space-y-1.5 font-semibold text-gray-800">
            Default Country of Origin
            <input
              maxLength={60}
              value={defaultCountry}
              onChange={(e) => setDefaultCountry(e.target.value)}
              placeholder="India"
              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-normal focus:border-forest"
            />
          </label>
        </div>
      </div>

      <label className="inline-flex items-center gap-2 font-semibold text-gray-800">
        <input
          type="checkbox"
          checked={active}
          onChange={(e) => setActive(e.target.checked)}
          className="h-4 w-4 accent-forest"
        />
        Active (Show in product &amp; purchase dropdowns)
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
        <Link
          href={categoryId ? `/admin/categories/${categoryId}` : "/admin/categories"}
          className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
        >
          <ArrowLeft className="h-4 w-4" /> Cancel
        </Link>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-full bg-forest px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-forest-light disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {busy ? "Saving..." : categoryId ? "Update Category & Defaults" : "Save Category"}
        </button>
      </div>
    </form>
  );
}
