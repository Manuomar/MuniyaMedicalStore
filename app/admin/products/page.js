"use client";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Plus, Search, Pencil, EyeOff, Eye, FileSpreadsheet, Package, AlertTriangle, XCircle, Clock, IndianRupee } from "lucide-react";
import AdminShell from "../../components/admin/AdminShell";
import Pagination from "../../components/admin/Pagination";
import SearchableSelect from "../../components/admin/SearchableSelect";
import AdminSearchBar from "../../components/admin/AdminSearchBar";
import ScheduleBadge from "../../components/ScheduleBadge";
import { formatINR, formatPackStock, isExpired, isNearExpiry } from "../../../lib/validate";

function ProductsContent() {
  const sp = useSearchParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [q, setQ] = useState("");
  const [scheduleFilter, setScheduleFilter] = useState("All");
  const [catFilter, setCatFilter] = useState(sp.get("category") || "");
  const [stockFilter, setStockFilter] = useState("All"); // "All" | "low" | "out" | "near" | "expired"
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const [r, cRes] = await Promise.all([
      fetch("/api/admin/products"),
      fetch("/api/admin/categories"),
    ]);
    if (r.status === 401) return (location.href = "/admin/login");
    const [data, cats] = await Promise.all([r.json(), cRes.json()]);
    if (Array.isArray(data)) setProducts(data);
    if (Array.isArray(cats)) setCategories(cats);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => {
    let totalUnits = 0;
    let low = 0;
    let out = 0;
    let near = 0;
    let expired = 0;
    let inactive = 0;
    let mrpValue = 0;
    let costValue = 0;
    for (const x of products) {
      if (x.active === false) inactive++;
      const st = Math.max(0, Number(x.stock || 0));
      totalUnits += st;
      if (st <= 0) out++;
      else if (st < (x.lowStockAt || 10)) low++;
      if (isExpired(x.expiryDate)) expired++;
      else if (isNearExpiry(x.expiryDate, 3)) near++;
      mrpValue += st * Number(x.mrp ?? x.price ?? 0);
      costValue += st * Number(x.purchasePrice ?? x.price ?? 0);
    }
    return { total: products.length, totalUnits, low, out, near, expired, inactive, mrpValue, costValue };
  }, [products]);

  const catOptions = useMemo(() => {
    const set = new Set(categories.map((c) => c.name));
    for (const p of products) if (p.category) set.add(p.category);
    return [...set].sort().map((name) => ({ value: name, label: name }));
  }, [categories, products]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = products.filter((x) => {
      if (scheduleFilter !== "All" && (x.schedule || "OTC") !== scheduleFilter) return false;
      if (catFilter && String(x.category || "").toLowerCase() !== catFilter.toLowerCase()) return false;
      if (stockFilter === "low" && !(x.stock > 0 && x.stock < (x.lowStockAt || 10))) return false;
      if (stockFilter === "out" && !(x.stock <= 0)) return false;
      if (stockFilter === "near" && (isExpired(x.expiryDate) || !isNearExpiry(x.expiryDate, 3))) return false;
      if (stockFilter === "expired" && !isExpired(x.expiryDate)) return false;
      if (stockFilter === "inactive" && x.active !== false) return false;
      if (!s) return true;
      return `${x.name} ${x.genericName || ""} ${x.category || ""} ${x.batchNo || ""} ${x.agentName || ""}`
        .toLowerCase()
        .includes(s);
    });
    // Always keep inactive / hidden medicines at the bottom of the queue
    return [...list].sort((a, b) => Number(a.active === false) - Number(b.active === false));
  }, [products, q, scheduleFilter, catFilter, stockFilter]);

  const pageRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  /* Hard delete disabled for audit integrity — use Hide / Show instead
  async function remove(x) {
    if (!confirm(`Delete "${x.name}"?`)) return;
    const r = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ _id: x._id, remove: true }),
    });
    if (r.ok) {
      setMsg(`Deleted "${x.name}".`);
      load();
    }
  }
  */

  async function toggleActive(x) {
    const nextActive = x.active === false;
    const r = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...x, active: nextActive }),
    });
    if (r.ok) {
      setMsg(`${nextActive ? "Unhidden" : "Hidden"} "${x.name}".`);
      load();
    }
  }

  return (
    <AdminShell
      title="Products & Stock"
      subtitle="Manage inventory, MRP/selling price, expiry batches, and optional supplier/agent linkage."
      actions={
        <>
          <Link
            href="/admin/purchases/new"
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> Buy Stock
          </Link>
          <Link
            href="/admin/products/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-4 py-2 text-xs font-semibold text-white hover:bg-forest-light"
          >
            <Plus className="h-4 w-4" /> Add Product
          </Link>
        </>
      }
    >
      {msg && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          {msg}
        </div>
      )}

      {/* Stock Summary Cards (click to filter) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
        <button
          type="button"
          onClick={() => { setStockFilter("All"); setPage(1); }}
          className={`rounded-xl border p-3.5 text-left transition ${stockFilter === "All" ? "border-forest bg-gold-soft" : "border-gray-200 bg-white hover:border-forest"}`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500">
            <Package className="h-3.5 w-3.5 text-forest" /> Total SKUs
          </div>
          <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{stats.total}</div>
          <div className="text-[10px] text-gray-500 tabular-nums">{stats.totalUnits} total units</div>
        </button>

        <button
          type="button"
          onClick={() => { setStockFilter(stockFilter === "low" ? "All" : "low"); setPage(1); }}
          className={`rounded-xl border p-3.5 text-left transition ${stockFilter === "low" ? "border-amber-500 bg-amber-50" : "border-amber-200 bg-amber-50/40 hover:border-amber-400"}`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-800">
            <AlertTriangle className="h-3.5 w-3.5" /> Below Threshold
          </div>
          <div className="mt-1 text-xl font-bold text-amber-950 tabular-nums">{stats.low}</div>
          <div className="text-[10px] text-amber-700">Low stock alert</div>
        </button>

        <button
          type="button"
          onClick={() => { setStockFilter(stockFilter === "out" ? "All" : "out"); setPage(1); }}
          className={`rounded-xl border p-3.5 text-left transition ${stockFilter === "out" ? "border-red-500 bg-red-50" : "border-red-200 bg-red-50/40 hover:border-red-400"}`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-red-800">
            <XCircle className="h-3.5 w-3.5" /> Out of Stock
          </div>
          <div className="mt-1 text-xl font-bold text-red-950 tabular-nums">{stats.out}</div>
          <div className="text-[10px] text-red-700">0 units left</div>
        </button>

        <button
          type="button"
          onClick={() => { setStockFilter(stockFilter === "near" ? "All" : "near"); setPage(1); }}
          className={`rounded-xl border p-3.5 text-left transition ${stockFilter === "near" ? "border-orange-500 bg-orange-50" : "border-orange-200 bg-orange-50/40 hover:border-orange-400"}`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-orange-800">
            <Clock className="h-3.5 w-3.5" /> Near Expiry
          </div>
          <div className="mt-1 text-xl font-bold text-orange-950 tabular-nums">{stats.near}</div>
          <div className="text-[10px] text-orange-700">Within 3 months</div>
        </button>

        <button
          type="button"
          onClick={() => { setStockFilter(stockFilter === "expired" ? "All" : "expired"); setPage(1); }}
          className={`rounded-xl border p-3.5 text-left transition ${stockFilter === "expired" ? "border-rose-600 bg-rose-100" : "border-rose-200 bg-rose-50/40 hover:border-rose-400"}`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-rose-800">
            <AlertTriangle className="h-3.5 w-3.5" /> Expired
          </div>
          <div className="mt-1 text-xl font-bold text-rose-950 tabular-nums">{stats.expired}</div>
          <div className="text-[10px] text-rose-700">Remove / return</div>
        </button>

        <button
          type="button"
          onClick={() => { setStockFilter(stockFilter === "inactive" ? "All" : "inactive"); setPage(1); }}
          className={`rounded-xl border p-3.5 text-left transition ${stockFilter === "inactive" ? "border-gray-500 bg-gray-100" : "border-gray-200 bg-white hover:border-gray-400"}`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-600">
            <EyeOff className="h-3.5 w-3.5" /> Inactive / Hidden
          </div>
          <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{stats.inactive}</div>
          <div className="text-[10px] text-gray-500">Queued last</div>
        </button>

        <div className="rounded-xl border border-gray-200 bg-white p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500">
            <IndianRupee className="h-3.5 w-3.5 text-forest" /> Stock Value
          </div>
          <div className="mt-1 text-base font-bold text-gray-900 tabular-nums">{formatINR(stats.costValue)}</div>
          <div className="text-[10px] text-gray-500 tabular-nums">MRP: {formatINR(stats.mrpValue)}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-start gap-2.5">
        <AdminSearchBar
          value={q}
          onSearch={(val) => {
            setQ(val);
            setPage(1);
          }}
          placeholder="Search name, salt, batch, supplier..."
          className="w-full sm:w-96"
        />
        <div className="w-full sm:w-56">
          <SearchableSelect
            options={catOptions}
            value={catFilter}
            onChange={(val) => {
              setCatFilter(val);
              setPage(1);
            }}
            placeholder="All Categories"
            searchPlaceholder="Filter category..."
          />
        </div>
        <select
          value={scheduleFilter}
          onChange={(e) => {
            setScheduleFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-800"
        >
          <option value="All">All Schedules</option>
          <option value="OTC">OTC</option>
          <option value="H">Schedule H</option>
          <option value="H1">Schedule H1</option>
          <option value="X">Schedule X</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-left text-xs">
            <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
              <tr>
                <th className="px-4 py-3">Medicine / Brand</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Schedule</th>
                <th className="px-4 py-3">Supplier / Agent</th>
                <th className="px-4 py-3 text-right">MRP / Price</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="px-4 py-3">Batch / Expiry</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {!pageRows.length ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-gray-500">
                    No products found.
                  </td>
                </tr>
              ) : (
                pageRows.map((x) => {
                  const expired = isExpired(x.expiryDate);
                  const nearExp = !expired && isNearExpiry(x.expiryDate, 3);
                  const low = x.stock > 0 && x.stock < (x.lowStockAt || 10);
                  return (
                    <tr key={x._id} className={`hover:bg-gray-50 ${x.active === false ? "opacity-60" : ""}`}>
                      <td className="px-4 py-3">
                        <Link href={`/admin/products/${x._id}`} className="font-semibold text-gray-900 hover:text-forest hover:underline">
                          {x.name}
                        </Link>
                        {(x.packSize || x.active === false) && (
                          <div className="text-[11px] text-gray-500">
                            {x.packSize || ""}{x.active === false ? (x.packSize ? " · (Hidden)" : "(Hidden)") : ""}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {x.category ? (
                          <button
                            type="button"
                            onClick={() => {
                              setCatFilter(x.category);
                              setPage(1);
                            }}
                            className="inline-flex rounded-full border border-gray-200 bg-gray-50 px-2.5 py-0.5 text-[11px] font-medium text-gray-800 hover:border-forest hover:bg-gold-soft hover:text-forest"
                            title={`Filter by ${x.category}`}
                          >
                            {x.category}
                          </button>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <ScheduleBadge schedule={x.schedule || (x.rx ? "H" : "OTC")} />
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {x.agentId ? (
                          <Link href={`/admin/agents/${x.agentId}`} className="font-medium text-forest hover:underline">
                            {x.agentName || "View Agent"}
                          </Link>
                        ) : (
                          x.agentName || "—"
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        <div className="font-bold text-gray-900">₹{Number(x.price).toFixed(2)}</div>
                        {Number(x.mrp) > Number(x.price) && (
                          <div className="text-[11px] text-gray-400 line-through">₹{Number(x.mrp).toFixed(2)}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            x.stock <= 0
                              ? "bg-red-100 text-red-800"
                              : low
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-50 text-emerald-800"
                          }`}
                        >
                          {formatPackStock(x)}
                        </span>
                        {x.allowLooseSale && Number(x.unitsPerPack || 1) > 1 && (
                          <div className="text-[10px] text-gray-500">
                            {Number(x.stock) * Number(x.unitsPerPack) + Number(x.looseUnits || 0)} {x.unitLabel || "Tab"}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div>{x.batchNo || "—"}</div>
                        <div className={expired ? "font-bold text-red-700" : nearExp ? "font-semibold text-amber-700" : "text-gray-500"}>
                          {x.expiryDate || "—"}{expired ? " (Expired)" : nearExp ? " (Near Exp)" : ""}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <Link
                          href={`/admin/products/${x._id}`}
                          title="View Details & Stock Ledger"
                          className="mr-1 inline-flex items-center gap-1 rounded-md border border-gray-200 px-2 py-1.5 font-semibold text-gray-800 hover:bg-gray-100"
                        >
                          <Eye className="h-3.5 w-3.5" /> View
                        </Link>
                        <Link
                          href={`/admin/products/${x._id}/edit`}
                          title="Edit"
                          className="mr-1 inline-flex items-center rounded-md border border-gray-200 p-1.5 text-gray-700 hover:bg-gray-100"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => toggleActive(x)}
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1.5 font-semibold ${
                            x.active !== false
                              ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                              : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                          }`}
                          title={x.active !== false ? "Hide medicine" : "Show medicine"}
                        >
                          {x.active !== false ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          {x.active !== false ? "Hide" : "Show"}
                        </button>
                        {/* Hard delete commented out — use Hide/Show to preserve billing history
                        <button type="button" onClick={() => remove(x)} title="Delete">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                        */}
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
    </AdminShell>
  );
}

export default function AdminProductsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-gray-500">Loading products...</div>}>
      <ProductsContent />
    </Suspense>
  );
}
