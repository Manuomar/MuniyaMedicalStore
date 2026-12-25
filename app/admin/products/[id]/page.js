"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Pencil,
  EyeOff,
  Eye,
  FileSpreadsheet,
  ArrowDownLeft,
  ArrowUpRight,
  AlertTriangle,
  Truck,
} from "lucide-react";
import AdminShell from "../../../components/admin/AdminShell";
import ScheduleBadge from "../../../components/ScheduleBadge";
import { calcPharmacyMargin, formatDateIN, formatINR, formatPackStock, isExpired, isNearExpiry } from "../../../../lib/validate";

export default function ProductDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [product, setProduct] = useState(null);
  const [purchases, setPurchases] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, pbRes, oRes] = await Promise.all([
        fetch(`/api/admin/product?id=${id}`),
        fetch("/api/admin/purchases"),
        fetch("/api/admin/orders"),
      ]);
      if (pRes.status === 401) return (location.href = "/admin/login");
      const [pData, pbData, oData] = await Promise.all([pRes.json(), pbRes.json(), oRes.json()]);
      if (!pRes.ok) setError(pData.error || "Product not found.");
      else setProduct(pData);
      if (Array.isArray(pbData)) setPurchases(pbData);
      if (Array.isArray(oData)) setOrders(oData);
    } catch {
      setError("Network error while loading medicine details.");
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const ledger = useMemo(() => {
    const entries = [];
    let totalIn = 0;
    let totalOut = 0;

    for (const b of purchases) {
      for (const it of b.items || []) {
        if (String(it.pid) !== String(id)) continue;
        const qty = Number(it.qty || 0);
        const freeQty = Number(it.freeQty || 0);
        const units = qty + freeQty;
        totalIn += units;
        entries.push({
          key: `in-${b._id}-${it.batchNo || ""}-${qty}`,
          date: b.billDate || b.createdAt,
          type: "IN",
          ref: b.billNo,
          href: `/admin/purchases/${b._id}`,
          party: b.agentName || "Direct Supplier",
          batchNo: it.batchNo || "",
          units,
          note: freeQty > 0 ? `${qty} + ${freeQty} Free` : `${qty} billed`,
          rate: Number(it.purchaseRate || 0),
        });
      }
    }

    for (const o of orders) {
      if (o.status === "Cancelled") continue;
      for (const it of o.items || []) {
        if (String(it.pid) !== String(id)) continue;
        const units = Number(it.qty || 0);
        totalOut += units;
        entries.push({
          key: `out-${o._id}-${units}`,
          date: o.createdAt,
          type: "OUT",
          ref: o.invoiceNo || o._id.slice(-8),
          href: `/admin/orders/${o._id}`,
          party: `${o.source === "POS" ? "Counter (POS)" : "Online"} · ${o.name}`,
          batchNo: it.batchNo || "",
          units,
          note: o.paymentMethod || "COD",
          rate: Number(it.price || 0),
        });
      }
    }

    entries.sort((a, b) => new Date(b.date) - new Date(a.date));
    return { entries, totalIn, totalOut };
  }, [purchases, orders, id]);

  /* Hard delete disabled for audit integrity — use Hide / Show instead
  async function handleDelete() {
    if (!product || !confirm(`Delete "${product.name}"? This cannot be undone.`)) return;
    const r = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ _id: product._id, remove: true }),
    });
    if (r.ok) router.push("/admin/products");
    else {
      const j = await r.json().catch(() => ({}));
      setError(j.error || "Could not delete product.");
    }
  }
  */

  async function toggleActive() {
    if (!product) return;
    const nextActive = product.active === false;
    const r = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...product, active: nextActive }),
    });
    if (r.ok) await load();
    else {
      const j = await r.json().catch(() => ({}));
      setError(j.error || "Could not update product visibility.");
    }
  }

  if (loading) {
    return (
      <AdminShell title="Medicine Details">
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-sm text-gray-500">Loading medicine...</div>
      </AdminShell>
    );
  }

  if (!product) {
    return (
      <AdminShell title="Medicine Not Found">
        <div className="space-y-3">
          {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
          <Link href="/admin/products" className="text-sm font-semibold text-forest underline">← Back to Products</Link>
        </div>
      </AdminShell>
    );
  }

  const expired = isExpired(product.expiryDate);
  const nearExp = !expired && isNearExpiry(product.expiryDate, 3);
  const low = product.stock > 0 && product.stock < (product.lowStockAt || 10);
  const m = calcPharmacyMargin({
    purchaseRate: product.purchasePrice || 0,
    qty: 1,
    freeQty: 0,
    mrp: product.mrp ?? product.price,
    sellingPrice: product.price,
    gstRate: product.gstRate ?? 12,
  });
  const marginPct = m.hasData ? m.marginPct : null;

  return (
    <AdminShell
      title={product.name}
      subtitle={`${product.category}${product.genericName ? ` · ${product.genericName}` : ""}${product.packSize ? ` · ${product.packSize}` : ""}`}
      actions={
        <>
          <Link href="/admin/products" className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50">
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </Link>
          <Link
            href={`/admin/purchases/new?pid=${product._id}${product.agentId ? `&agentId=${product.agentId}` : ""}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-3.5 py-2 text-xs font-semibold text-white hover:bg-forest-light"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> Buy Stock
          </Link>
          <Link href={`/admin/products/${product._id}/edit`} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-50">
            <Pencil className="h-3.5 w-3.5" /> Edit
          </Link>
          <button
            type="button"
            onClick={toggleActive}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
              product.active !== false
                ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
            }`}
          >
            {product.active !== false ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {product.active !== false ? "Hide" : "Show"}
          </button>
          {/* Hard delete commented out — use Hide/Show to preserve billing history
          <button type="button" onClick={handleDelete}>Delete</button>
          */}
        </>
      }
    >
      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="text-xs font-medium text-gray-500">Current Stock</div>
          <div className={`mt-1 text-2xl font-bold tabular-nums ${product.stock <= 0 ? "text-red-700" : low ? "text-amber-700" : "text-gray-900"}`}>
            {formatPackStock(product)}
          </div>
          <div className="mt-1 text-[11px] text-gray-500 tabular-nums">
            {product.allowLooseSale && Number(product.unitsPerPack || 1) > 1
              ? `${Number(product.stock) * Number(product.unitsPerPack) + Number(product.looseUnits || 0)} ${product.unitLabel || "Tab"} total · `
              : ""}
            Low alert below {product.lowStockAt || 10}
          </div>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="text-xs font-medium text-gray-500">Selling Price / MRP</div>
          <div className="mt-1 text-2xl font-bold text-gray-900 tabular-nums">{formatINR(product.price)}</div>
          <div className="mt-1 text-[11px] text-gray-500 tabular-nums">
            MRP {formatINR(product.mrp ?? product.price)}{marginPct !== null ? ` · Margin ${marginPct}%` : ""}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="text-xs font-medium text-emerald-800">Total Purchased (IN)</div>
          <div className="mt-1 text-2xl font-bold text-emerald-950 tabular-nums">{ledger.totalIn}</div>
          <div className="mt-1 text-[11px] text-emerald-700">Last Rate: {product.purchasePrice ? formatINR(product.purchasePrice) : "—"}</div>
        </div>
        <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-4">
          <div className="text-xs font-medium text-sky-800">Total Sold (OUT)</div>
          <div className="mt-1 text-2xl font-bold text-sky-950 tabular-nums">{ledger.totalOut}</div>
          <div className="mt-1 text-[11px] text-sky-700">POS + Online (excl. cancelled)</div>
        </div>
      </div>

      {/* Product Specifications */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-gray-200 bg-white p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-900">Medicine Specifications</h2>
            <ScheduleBadge schedule={product.schedule || (product.rx ? "H" : "OTC")} />
          </div>
          <dl className="grid grid-cols-2 gap-y-2.5 gap-x-4">
            <div><dt className="text-gray-500">Manufacturer</dt><dd className="font-semibold text-gray-900">{product.manufacturer || "—"}</dd></div>
            <div><dt className="text-gray-500">Origin</dt><dd className="font-semibold text-gray-900">{product.countryOfOrigin || "India"}</dd></div>
            <div><dt className="text-gray-500">HSN / GST</dt><dd className="font-mono font-semibold text-gray-900">{product.hsn || "3004"} · {product.gstRate ?? 12}%</dd></div>
            <div><dt className="text-gray-500">Barcode / GTIN</dt><dd className="font-mono font-semibold text-gray-900">{product.gtin || "—"}</dd></div>
            <div><dt className="text-gray-500">Batch No.</dt><dd className="font-mono font-semibold text-gray-900">{product.batchNo || "—"}</dd></div>
            <div>
              <dt className="text-gray-500">Expiry</dt>
              <dd className={`font-semibold ${expired ? "text-red-700" : nearExp ? "text-amber-700" : "text-gray-900"}`}>
                {product.expiryDate || "—"}{expired ? " (Expired)" : nearExp ? " (Near Exp)" : ""}
              </dd>
            </div>
            <div className="col-span-2"><dt className="text-gray-500">Storage</dt><dd className="font-medium text-gray-800">{product.storageInfo || "—"}</dd></div>
          </dl>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5 space-y-3 text-xs">
          <h2 className="text-sm font-bold text-gray-900">Supplier &amp; Stock Control</h2>
          {product.agentId ? (
            <Link
              href={`/admin/agents/${product.agentId}`}
              className="flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 p-3.5 hover:border-forest"
            >
              <div className="flex items-center gap-2.5">
                <Truck className="h-5 w-5 text-forest" />
                <div>
                  <div className="font-bold text-gray-900">{product.agentName || "Linked Supplier"}</div>
                  <div className="text-[11px] text-gray-500">Click to view supplier bills &amp; details</div>
                </div>
              </div>
              <span className="font-semibold text-forest">View →</span>
            </Link>
          ) : (
            <div className="rounded-lg border border-dashed border-gray-200 p-3.5 text-gray-500">
              No default supplier linked yet. Link one automatically by creating a Purchase Bill or editing this product.
            </div>
          )}

          <div className="rounded-lg bg-emerald-50/70 p-3.5 text-[11px] text-emerald-950">
            <strong>Best Practice:</strong> Always add incoming stock through{" "}
            <Link href={`/admin/purchases/new?pid=${product._id}`} className="font-bold underline">
              Purchase Bills
            </Link>{" "}
            so GST ITC, batch/expiry, purchase rate, free scheme quantity, and supplier dues stay perfectly synced.
          </div>
          <div className="text-[11px] text-gray-500">
            Storefront visibility:{" "}
            <strong className={product.active !== false ? "text-emerald-700" : "text-gray-700"}>
              {product.active !== false ? "Visible (Active)" : "Hidden (Inactive)"}
            </strong>
          </div>
        </section>
      </div>

      {/* Stock Movement Ledger */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-gray-900">Stock Movement Ledger ({ledger.entries.length} entries)</h2>
          <p className="text-[11px] text-gray-500">Complete IN (Purchase Bills) and OUT (Counter POS &amp; Online Sales) history</p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100 text-left text-xs tabular-nums">
            <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
              <tr>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Bill / Invoice</th>
                <th className="px-4 py-2.5">Party / Channel</th>
                <th className="px-4 py-2.5">Batch</th>
                <th className="px-4 py-2.5 text-right">Rate</th>
                <th className="px-4 py-2.5 text-right">Qty Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {!ledger.entries.length ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                    No purchase or sales movements recorded yet.
                  </td>
                </tr>
              ) : (
                ledger.entries.map((e) => (
                  <tr key={e.key} className="hover:bg-gray-50">
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold ${
                          e.type === "IN" ? "bg-emerald-50 text-emerald-800" : "bg-sky-50 text-sky-800"
                        }`}
                      >
                        {e.type === "IN" ? <ArrowDownLeft className="h-3 w-3" /> : <ArrowUpRight className="h-3 w-3" />}
                        {e.type}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-gray-500">{formatDateIN(e.date)}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono font-semibold">
                      <Link href={e.href} className="text-forest hover:underline">{e.ref}</Link>
                    </td>
                    <td className="px-4 py-2.5 text-gray-700">
                      <div>{e.party}</div>
                      <div className="text-[10px] text-gray-400">{e.note}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-gray-600">{e.batchNo || "—"}</td>
                    <td className="px-4 py-2.5 text-right text-gray-700">{formatINR(e.rate)}</td>
                    <td className={`px-4 py-2.5 text-right font-bold ${e.type === "IN" ? "text-emerald-700" : "text-red-700"}`}>
                      {e.type === "IN" ? `+${e.units}` : `-${e.units}`}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AdminShell>
  );
}
