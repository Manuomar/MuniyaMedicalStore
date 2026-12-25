"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Pencil,
  Ban,
  CheckCircle2,
  Plus,
  Package,
  AlertTriangle,
  IndianRupee,
  XCircle,
  Hash,
  Star,
} from "lucide-react";
import AdminShell from "../../../components/admin/AdminShell";
import AdminSearchBar from "../../../components/admin/AdminSearchBar";
import ScheduleBadge from "../../../components/ScheduleBadge";
import { formatINR, isExpired, isNearExpiry } from "../../../../lib/validate";

export default function CategoryDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [category, setCategory] = useState(null);
  const [products, setProducts] = useState([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, pRes] = await Promise.all([
        fetch(`/api/admin/category?id=${id}`),
        fetch("/api/admin/products"),
      ]);
      if (cRes.status === 401) return (location.href = "/admin/login");
      const [cData, pData] = await Promise.all([cRes.json(), pRes.json()]);
      if (!cRes.ok) setError(cData.error || "Category not found.");
      else setCategory(cData);
      if (Array.isArray(pData)) setProducts(pData);
    } catch {
      setError("Network error while loading category details.");
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const catProducts = useMemo(() => {
    if (!category) return [];
    const target = String(category.name || "").trim().toLowerCase();
    return products.filter((p) => String(p.category || "").trim().toLowerCase() === target);
  }, [category, products]);

  const filteredProducts = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return catProducts;
    return catProducts.filter((p) =>
      `${p.name} ${p.genericName || ""} ${p.batchNo || ""} ${p.agentName || ""}`.toLowerCase().includes(s)
    );
  }, [catProducts, q]);

  const stats = useMemo(() => {
    let units = 0;
    let low = 0;
    let out = 0;
    let value = 0;
    for (const p of catProducts) {
      const st = Math.max(0, Number(p.stock || 0));
      units += st;
      if (st <= 0) out++;
      else if (st < (p.lowStockAt || 10)) low++;
      value += st * Number(p.purchasePrice ?? p.price ?? 0);
    }
    return { count: catProducts.length, units, low, out, value };
  }, [catProducts]);

  async function saveCategoryPatch(patch, successText) {
    if (!category) return;
    setError("");
    setMsg("");
    const r = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        _id: category._id,
        name: category.name,
        description: category.description || "",
        parentId: category.parentId || "",
        hsn: category.hsn || "3004",
        defaultGst: category.defaultGst ?? 12,
        defaultSchedule: category.defaultSchedule || "OTC",
        defaultLowStock: category.defaultLowStock ?? 10,
        defaultPackUnit: category.defaultPackUnit || "",
        defaultCountry: category.defaultCountry || "India",
        extraHsn: Array.isArray(category.extraHsn) ? category.extraHsn : [],
        active: category.active !== false,
        ...patch,
      }),
    });
    if (r.ok) {
      setMsg(successText);
      await load();
    } else {
      const j = await r.json().catch(() => ({}));
      setError(j.error || "Could not update category.");
    }
  }

  function toggleActive() {
    if (!category) return;
    const nextActive = category.active === false;
    saveCategoryPatch(
      { active: nextActive },
      `${nextActive ? "Enabled" : "Disabled"} category "${category.name}".`
    );
  }

  function toggleExtraHsn(idx) {
    if (!category) return;
    const extras = Array.isArray(category.extraHsn) ? [...category.extraHsn] : [];
    const target = extras[idx];
    if (!target) return;
    const nextActive = target.active === false;
    extras[idx] = { ...target, active: nextActive };
    saveCategoryPatch(
      { extraHsn: extras },
      `${nextActive ? "Enabled" : "Disabled"} HSN ${target.code} in "${category.name}".`
    );
  }

  if (loading) {
    return (
      <AdminShell title="Category Details">
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-sm text-gray-500">Loading category...</div>
      </AdminShell>
    );
  }

  if (!category) {
    return (
      <AdminShell title="Category Not Found">
        <div className="space-y-3">
          {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
          <Link href="/admin/categories" className="text-sm font-semibold text-forest underline">← Back to Categories</Link>
        </div>
      </AdminShell>
    );
  }

  const extraHsnList = Array.isArray(category.extraHsn) ? category.extraHsn : [];
  const sortedExtras = extraHsnList
    .map((ex, origIdx) => ({ ...ex, origIdx }))
    .sort((a, b) => Number(a.active === false) - Number(b.active === false));

  return (
    <AdminShell
      title={category.name}
      subtitle={category.description || "Category details, assigned HSN/GST codes, and medicines."}
      actions={
        <>
          <Link href="/admin/categories" className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50">
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </Link>
          <Link href="/admin/products/new" className="inline-flex items-center gap-1.5 rounded-full bg-forest px-3.5 py-2 text-xs font-semibold text-white hover:bg-forest-light">
            <Plus className="h-3.5 w-3.5" /> Add Medicine
          </Link>
          <Link href={`/admin/categories/${category._id}/edit`} className="inline-flex items-center gap-1.5 rounded-full border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-50">
            <Pencil className="h-3.5 w-3.5" /> Edit
          </Link>
          <button
            type="button"
            onClick={toggleActive}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold ${
              category.active !== false
                ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
            }`}
          >
            {category.active !== false ? <Ban className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            {category.active !== false ? "Disable" : "Enable"}
          </button>
        </>
      }
    >
      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">{error}</div>
      )}
      {msg && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900">{msg}</div>
      )}

      {/* Category KPI Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500"><Package className="h-3.5 w-3.5 text-forest" /> Medicines</div>
          <div className="mt-1 text-2xl font-bold text-gray-900 tabular-nums">{stats.count}</div>
          <div className="text-[11px] text-gray-500 tabular-nums">{stats.units} total stock units</div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-800"><AlertTriangle className="h-3.5 w-3.5" /> Below Threshold</div>
          <div className="mt-1 text-2xl font-bold text-amber-950 tabular-nums">{stats.low}</div>
        </div>
        <div className="rounded-2xl border border-red-200 bg-red-50/40 p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs font-medium text-red-800"><XCircle className="h-3.5 w-3.5" /> Out of Stock</div>
          <div className="mt-1 text-2xl font-bold text-red-950 tabular-nums">{stats.out}</div>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500"><IndianRupee className="h-3.5 w-3.5 text-forest" /> Stock Value</div>
          <div className="mt-1 text-2xl font-bold text-gray-900 tabular-nums">{formatINR(stats.value)}</div>
          <div className={`text-[11px] font-semibold ${category.active !== false ? "text-emerald-700" : "text-amber-700"}`}>
            {category.active !== false ? "Active" : "Disabled"}
          </div>
        </div>
      </div>

      {/* HSN & GST Codes List inside this Category */}
      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Hash className="h-4 w-4 text-forest" />
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                HSN &amp; GST Codes in {category.name} ({1 + extraHsnList.length})
              </h2>
              <p className="text-[11px] text-gray-500">
                Only active HSN codes appear in the dependent dropdown when adding products or purchase bills.
              </p>
            </div>
          </div>
          <Link
            href="/admin/hsn"
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-mint-bubble px-3.5 py-1.5 text-xs font-semibold text-forest hover:bg-mint-soft"
          >
            <Pencil className="h-3 w-3" /> Edit / Add HSNs
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100 text-left text-xs">
            <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
              <tr>
                <th className="px-4 py-2.5">HSN Code</th>
                <th className="px-4 py-2.5">Label / Use</th>
                <th className="px-4 py-2.5">GST Rate</th>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {/* Primary Default HSN Row */}
              <tr className="bg-mint-soft/30">
                <td className="px-4 py-3 font-mono text-xs font-extrabold text-forest">
                  {category.hsn || "3004"}
                </td>
                <td className="px-4 py-3 font-medium text-gray-800">
                  Primary default for {category.name}
                </td>
                <td className="px-4 py-3 font-bold text-sky-800 tabular-nums">
                  {category.defaultGst ?? 12}% GST
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-bold text-amber-800 ring-1 ring-amber-200">
                    <Star className="h-2.5 w-2.5" /> Primary
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800">
                    Active
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <Link
                    href="/admin/hsn"
                    className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-gray-700 hover:bg-gray-50"
                  >
                    <Pencil className="h-3 w-3" /> Edit
                  </Link>
                </td>
              </tr>

              {/* Additional HSN Rows */}
              {sortedExtras.map((ex) => {
                const disabled = ex.active === false;
                return (
                  <tr key={`${ex.code}-${ex.origIdx}`} className={disabled ? "bg-gray-50/70 opacity-65" : "hover:bg-gray-50"}>
                    <td className={`px-4 py-3 font-mono text-xs font-bold ${disabled ? "line-through text-gray-500" : "text-gray-900"}`}>
                      {ex.code}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{ex.label || "Additional HSN"}</td>
                    <td className="px-4 py-3 font-bold text-sky-800 tabular-nums">{ex.gst}% GST</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10.5px] font-semibold text-gray-600">
                        Additional
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${disabled ? "bg-gray-200 text-gray-600" : "bg-emerald-50 text-emerald-800"}`}>
                        {disabled ? "Disabled" : "Active"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleExtraHsn(ex.origIdx)}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                          disabled
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                            : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                        }`}
                      >
                        {disabled ? <CheckCircle2 className="h-3 w-3" /> : <Ban className="h-3 w-3" />}
                        {disabled ? "Enable" : "Disable"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Search within category */}
      <AdminSearchBar
        value={q}
        onSearch={setQ}
        placeholder={`Search medicines inside ${category.name}...`}
        className="max-w-md"
      />

      {/* Medicines inside this category */}
      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs">
        <div className="border-b border-gray-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-gray-900">Medicines in {category.name} ({filteredProducts.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100 text-left text-xs tabular-nums">
            <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
              <tr>
                <th className="px-4 py-3">Medicine</th>
                <th className="px-4 py-3">Schedule</th>
                <th className="px-4 py-3">Supplier / Agent</th>
                <th className="px-4 py-3">Batch / Expiry</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="px-4 py-3 text-right">MRP / Selling</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {!filteredProducts.length ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                    No medicines found in this category yet.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  const expired = isExpired(p.expiryDate);
                  const nearExp = !expired && isNearExpiry(p.expiryDate, 3);
                  const low = p.stock > 0 && p.stock < (p.lowStockAt || 10);
                  return (
                    <tr
                      key={p._id}
                      onClick={(e) => {
                        if (e.target.closest("a")) return;
                        router.push(`/admin/products/${p._id}`);
                      }}
                      className="cursor-pointer hover:bg-gray-50"
                    >
                      <td className="px-4 py-3">
                        <Link href={`/admin/products/${p._id}`} className="font-semibold text-gray-900 hover:text-forest hover:underline">
                          {p.name}
                        </Link>
                        {p.packSize && <div className="text-[11px] text-gray-500">{p.packSize}</div>}
                      </td>
                      <td className="px-4 py-3"><ScheduleBadge schedule={p.schedule || "OTC"} /></td>
                      <td className="px-4 py-3 text-gray-600">
                        {p.agentId ? (
                          <Link href={`/admin/agents/${p.agentId}`} className="font-medium text-forest hover:underline">
                            {p.agentName || "View Agent"}
                          </Link>
                        ) : (
                          p.agentName || "—"
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono">{p.batchNo || "—"}</div>
                        <div className={expired ? "font-bold text-red-700" : nearExp ? "font-semibold text-amber-700" : "text-gray-500"}>
                          {p.expiryDate || "—"}{expired ? " (Expired)" : nearExp ? " (Near Exp)" : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${p.stock <= 0 ? "bg-red-100 text-red-800" : low ? "bg-amber-100 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}>
                          {p.stock}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="font-bold text-gray-900">₹{Number(p.price).toFixed(2)}</div>
                        {Number(p.mrp) > Number(p.price) && (
                          <div className="text-[11px] text-gray-400 line-through">₹{Number(p.mrp).toFixed(2)}</div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AdminShell>
  );
}
