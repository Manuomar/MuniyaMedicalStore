"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Eye, Pencil, Ban, Tags, CheckCircle2, EyeOff, Package, FolderTree, Table2 } from "lucide-react";
import AdminShell from "../../components/admin/AdminShell";
import AdminSearchBar from "../../components/admin/AdminSearchBar";
import CategoryTree from "../../components/admin/CategoryTree";
import Pagination from "../../components/admin/Pagination";

export default function AdminCategoriesPage() {
  const router = useRouter();
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [viewMode, setViewMode] = useState("table"); // "table" | "tree"
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("All"); // "All" | "active" | "hidden" | "used"
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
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

  const metricsMap = useMemo(() => {
    const map = new Map();
    for (const p of products) {
      const k = String(p.category || "").trim().toLowerCase();
      if (!k) continue;
      const cur = map.get(k) || { count: 0, units: 0 };
      cur.count += 1;
      cur.units += Math.max(0, Number(p.stock || 0));
      map.set(k, cur);
    }
    return map;
  }, [products]);

  const stats = useMemo(() => {
    const total = categories.length;
    const activeCount = categories.filter((c) => c.active !== false).length;
    const hiddenCount = total - activeCount;
    const usedCount = categories.filter((c) => (metricsMap.get(c.name.toLowerCase())?.count || 0) > 0).length;
    return { total, activeCount, hiddenCount, usedCount };
  }, [categories, metricsMap]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = categories.filter((c) => {
      if (filter === "active" && c.active === false) return false;
      if (filter === "hidden" && c.active !== false) return false;
      if (filter === "used" && !(metricsMap.get(c.name.toLowerCase())?.count > 0)) return false;
      if (!s) return true;
      return `${c.name} ${c.description || ""} ${c.hsn || ""}`.toLowerCase().includes(s);
    });
    // Always keep disabled / inactive categories at the bottom of the queue
    return [...list].sort((a, b) => Number(a.active === false) - Number(b.active === false));
  }, [categories, q, filter, metricsMap]);

  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  async function toggleActive(cat) {
    const nextActive = cat.active === false;
    const r = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        _id: cat._id,
        name: cat.name,
        description: cat.description || "",
        parentId: cat.parentId || "",
        hsn: cat.hsn || "3004",
        defaultGst: cat.defaultGst ?? 12,
        defaultSchedule: cat.defaultSchedule || "OTC",
        defaultLowStock: cat.defaultLowStock ?? 10,
        defaultPackUnit: cat.defaultPackUnit || "",
        defaultCountry: cat.defaultCountry || "India",
        extraHsn: Array.isArray(cat.extraHsn) ? cat.extraHsn : [],
        active: nextActive,
      }),
    });
    if (r.ok) {
      setMsg({
        type: "success",
        text: `${nextActive ? "Enabled" : "Disabled"} "${cat.name}".`,
      });
      load();
    } else {
      setMsg({ type: "error", text: "Could not update category status." });
    }
  }

  return (
    <AdminShell
      title="Medicine Categories"
      subtitle="Manage medicine categories separately. Use Settings → HSN & GST Codes to configure default tax codes."
      actions={
        <div className="flex items-center gap-2">
          <Link
            href="/admin/hsn"
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-3.5 py-2 text-xs font-semibold text-forest hover:bg-mint-soft"
          >
            HSN &amp; GST Codes →
          </Link>
          <Link
            href="/admin/categories/new"
            className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-2 text-xs font-semibold text-white hover:bg-forest-light"
          >
            <Plus className="h-4 w-4" /> Add Category
          </Link>
        </div>
      }
    >
      {msg.text && (
        <div role="status" className={`rounded-lg border px-4 py-2.5 text-xs font-medium ${msg.type === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}>
          {msg.text}
        </div>
      )}

      {/* Top KPI Stats Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button type="button" onClick={() => { setFilter("All"); setPage(1); }} className={`rounded-xl border p-3.5 text-left transition ${filter === "All" ? "border-forest bg-gold-soft" : "border-gray-200 bg-white hover:border-forest"}`}>
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500"><Tags className="h-3.5 w-3.5 text-forest" /> Total Categories</div>
          <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{stats.total}</div>
        </button>
        <button type="button" onClick={() => { setFilter(filter === "active" ? "All" : "active"); setPage(1); }} className={`rounded-xl border p-3.5 text-left transition ${filter === "active" ? "border-emerald-500 bg-emerald-50" : "border-emerald-200 bg-emerald-50/40 hover:border-emerald-400"}`}>
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-800"><CheckCircle2 className="h-3.5 w-3.5" /> Active</div>
          <div className="mt-1 text-xl font-bold text-emerald-950 tabular-nums">{stats.activeCount}</div>
        </button>
        <button type="button" onClick={() => { setFilter(filter === "used" ? "All" : "used"); setPage(1); }} className={`rounded-xl border p-3.5 text-left transition ${filter === "used" ? "border-sky-500 bg-sky-50" : "border-sky-200 bg-sky-50/40 hover:border-sky-400"}`}>
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-sky-800"><Package className="h-3.5 w-3.5" /> With Medicines</div>
          <div className="mt-1 text-xl font-bold text-sky-950 tabular-nums">{stats.usedCount}</div>
        </button>
        <button type="button" onClick={() => { setFilter(filter === "hidden" ? "All" : "hidden"); setPage(1); }} className={`rounded-xl border p-3.5 text-left transition ${filter === "hidden" ? "border-gray-500 bg-gray-100" : "border-gray-200 bg-white hover:border-gray-400"}`}>
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-600"><EyeOff className="h-3.5 w-3.5" /> Inactive / Disabled</div>
          <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{stats.hiddenCount}</div>
        </button>
      </div>

      {/* Search Bar */}
      <AdminSearchBar
        value={q}
        onSearch={(val) => {
          setQ(val);
          setPage(1);
        }}
        placeholder="Search category name, description, or HSN code..."
        className="max-w-md"
      />

      {viewMode === "tree" ? (
        <CategoryTree
          categories={filtered}
          metricsMap={metricsMap}
          onSaved={load}
        />
      ) : (
      /* Full-Width Categories Table */
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-left text-xs">
            <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
              <tr>
                <th className="px-4 py-3">Category Name</th>
                <th className="px-4 py-3">Default HSN</th>
                <th className="px-4 py-3">GST / Sch</th>
                <th className="px-4 py-3 text-center">Medicines</th>
                <th className="px-4 py-3 text-right">Stock Units</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {!pageRows.length ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-gray-500">
                    No matching categories found.
                  </td>
                </tr>
              ) : (
                pageRows.map((c) => {
                  const m = metricsMap.get(c.name.toLowerCase()) || { count: 0, units: 0 };
                  return (
                    <tr
                      key={c._id}
                      onClick={(e) => {
                        if (e.target.closest("a,button")) return;
                        router.push(`/admin/categories/${c._id}`);
                      }}
                      className="cursor-pointer hover:bg-gray-50"
                    >
                      <td className="px-4 py-3">
                        <Link href={`/admin/categories/${c._id}`} className="font-semibold text-gray-900 hover:text-forest hover:underline">
                          {c.name}
                        </Link>
                        {c.description && <div className="truncate text-[11px] text-gray-500">{c.description}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-md border border-emerald-200 bg-mint-bubble px-2 py-0.5 font-mono text-[11px] font-bold text-forest">
                          {c.hsn || "3004"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[11px] font-semibold text-gray-700 tabular-nums">
                        {c.defaultGst ?? 12}% · {c.defaultSchedule || "OTC"}
                      </td>
                      <td className="px-4 py-3 text-center tabular-nums">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${m.count > 0 ? "bg-gold-soft text-forest" : "bg-gray-100 text-gray-500"}`}>
                          {m.count}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-gray-800 tabular-nums">{m.units}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${c.active !== false ? "bg-emerald-50 text-emerald-800" : "bg-gray-100 text-gray-600"}`}>
                          {c.active !== false ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <Link
                          href={`/admin/categories/${c._id}`}
                          className="mr-1 inline-flex items-center gap-1 rounded-md border border-gray-200 px-2 py-1.5 font-semibold text-gray-800 hover:bg-gray-100"
                        >
                          <Eye className="h-3.5 w-3.5" /> View
                        </Link>
                        <Link
                          href={`/admin/categories/${c._id}/edit`}
                          title="Edit"
                          className="mr-1 inline-flex items-center rounded-md border border-gray-200 p-1.5 text-gray-700 hover:bg-gray-100"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => toggleActive(c)}
                          title={c.active !== false ? "Disable category" : "Enable category"}
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1.5 font-semibold ${
                            c.active !== false
                              ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                              : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                          }`}
                        >
                          {c.active !== false ? <Ban className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                          {c.active !== false ? "Disable" : "Enable"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          total={filtered.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(n) => {
            setPageSize(n);
            setPage(1);
          }}
        />
      </div>
      )}
    </AdminShell>
  );
}
