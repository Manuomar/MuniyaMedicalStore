"use client";
import { useMemo, useState } from "react";
import { Plus, Search, Pencil, Trash2, Upload, X, AlertTriangle } from "lucide-react";
import ScheduleBadge from "../ScheduleBadge";
import { CATEGORIES, GST_RATES, SCHEDULES } from "../../../lib/constants";
import { isExpired, isNearExpiry } from "../../../lib/validate";

const BLANK = {
  name: "",
  genericName: "",
  category: "Medicines",
  manufacturer: "",
  packSize: "",
  countryOfOrigin: "India",
  mrp: "",
  price: "",
  ptr: "",
  ptc: "",
  gstRate: 12,
  hsn: "3004",
  gtin: "",
  stock: "",
  lowStockAt: 10,
  batchNo: "",
  expiryDate: "",
  schedule: "OTC",
  storageInfo: "",
  imageUrl: "",
  active: true,
};

export default function ProductsTab({ products, post, onToast, onSeedDemo, hospitalMode }) {
  const [formOpen, setFormOpen] = useState(false);
  const [p, setP] = useState(BLANK);
  const [q, setQ] = useState("");
  const [uploading, setUploading] = useState(false);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return products.filter(
      (x) =>
        !s ||
        `${x.name} ${x.genericName || ""} ${x.category || ""} ${x.batchNo || ""} ${x.manufacturer || ""}`
          .toLowerCase()
          .includes(s)
    );
  }, [products, q]);

  const priceAboveMrp =
    p.price !== "" && p.mrp !== "" && Number(p.price) > Number(p.mrp);

  async function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      const r = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const j = await r.json();
      if (r.ok && j.url) {
        setP((prev) => ({ ...prev, imageUrl: j.url }));
        onToast("success", "Product image uploaded!");
      } else {
        onToast("error", j.error || "Image upload failed.");
      }
    } catch {
      onToast("error", "Upload network error");
    }
    setUploading(false);
  }

  async function save(e) {
    e.preventDefault();
    if (priceAboveMrp) {
      onToast("error", "DPCO Rule: Selling price cannot exceed MRP.");
      return;
    }
    const ok = await post("products", p, p._id ? "Product updated!" : "Product added!");
    if (ok) {
      setP(BLANK);
      setFormOpen(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search products, salt, batch..."
            className="w-full rounded-xl border border-sand bg-white py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {products.length === 0 && (
            <button
              type="button"
              onClick={onSeedDemo}
              className="rounded-xl border border-gold bg-gold-soft px-4 py-2 text-xs font-semibold text-forest hover:bg-sand"
            >
              Load Sample Demo Products
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setP(BLANK);
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-sm font-semibold text-white hover:bg-forest-light"
          >
            <Plus className="h-4 w-4" /> Add Product
          </button>
        </div>
      </div>

      {/* Add / Edit Modal Form */}
      {formOpen && (
        <div className="rounded-2xl border-2 border-gold/50 bg-white p-5 shadow-md space-y-4">
          <div className="flex items-center justify-between border-b border-sand pb-3">
            <h3 className="font-serif text-2xl font-bold text-forest">
              {p._id ? "Edit Product" : "Add New Medicine / Product"}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg p-1 text-muted hover:bg-cream"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={save} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            <label className="space-y-1 font-semibold text-forest">
              Medicine / Brand Name *
              <input
                required
                maxLength={120}
                value={p.name}
                onChange={(e) => setP({ ...p, name: e.target.value })}
                className="w-full rounded-lg border border-sand px-3 py-2 text-sm font-normal"
              />
            </label>
            <label className="space-y-1 font-semibold text-forest">
              Generic / Salt Composition
              <input
                maxLength={160}
                value={p.genericName || ""}
                onChange={(e) => setP({ ...p, genericName: e.target.value })}
                placeholder="e.g. Paracetamol IP 500mg"
                className="w-full rounded-lg border border-sand px-3 py-2 text-sm font-normal"
              />
            </label>
            <label className="space-y-1 font-semibold text-forest">
              Category
              <select
                value={p.category}
                onChange={(e) => setP({ ...p, category: e.target.value })}
                className="w-full rounded-lg border border-sand bg-white px-3 py-2 text-sm font-normal"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>

            <label className="space-y-1 font-semibold text-forest">
              Manufacturer
              <input
                maxLength={120}
                value={p.manufacturer || ""}
                onChange={(e) => setP({ ...p, manufacturer: e.target.value })}
                className="w-full rounded-lg border border-sand px-3 py-2 text-sm font-normal"
              />
            </label>
            <label className="space-y-1 font-semibold text-forest">
              Pack Size
              <input
                maxLength={60}
                placeholder="Strip of 10 Tablets"
                value={p.packSize || ""}
                onChange={(e) => setP({ ...p, packSize: e.target.value })}
                className="w-full rounded-lg border border-sand px-3 py-2 text-sm font-normal"
              />
            </label>
            <label className="space-y-1 font-semibold text-forest">
              Country of Origin *
              <input
                required
                maxLength={60}
                value={p.countryOfOrigin || "India"}
                onChange={(e) => setP({ ...p, countryOfOrigin: e.target.value })}
                className="w-full rounded-lg border border-sand px-3 py-2 text-sm font-normal"
              />
            </label>

            <label className="space-y-1 font-semibold text-forest">
              MRP (₹ incl. GST) *
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={p.mrp}
                onChange={(e) => setP({ ...p, mrp: e.target.value })}
                className="w-full rounded-lg border border-sand px-3 py-2 text-sm font-normal"
              />
            </label>
            <label className="space-y-1 font-semibold text-forest">
              Selling Price (₹ ≤ MRP) *
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={p.price}
                onChange={(e) => setP({ ...p, price: e.target.value })}
                className={`w-full rounded-lg border px-3 py-2 text-sm font-normal ${
                  priceAboveMrp ? "border-red-500 bg-red-50" : "border-sand"
                }`}
              />
              {priceAboveMrp && (
                <span className="text-[11px] text-red-700 inline-flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3" /> Cannot exceed MRP (DPCO Rule)
                </span>
              )}
            </label>
            <label className="space-y-1 font-semibold text-forest">
              Drug Schedule *
              <select
                value={p.schedule || "OTC"}
                onChange={(e) => setP({ ...p, schedule: e.target.value })}
                className="w-full rounded-lg border border-sand bg-white px-3 py-2 text-sm font-normal"
              >
                {Object.values(SCHEDULES).map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} — {s.fullLabel.slice(0, 42)}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 font-semibold text-forest">
              Stock Quantity *
              <input
                required
                type="number"
                min="0"
                step="1"
                value={p.stock}
                onChange={(e) => setP({ ...p, stock: e.target.value })}
                className="w-full rounded-lg border border-sand px-3 py-2 text-sm font-normal"
              />
            </label>
            <label className="space-y-1 font-semibold text-forest">
              Batch No. (Rule 65)
              <input
                maxLength={40}
                value={p.batchNo || ""}
                onChange={(e) => setP({ ...p, batchNo: e.target.value.toUpperCase() })}
                placeholder="AB2601"
                className="w-full rounded-lg border border-sand px-3 py-2 text-sm font-normal uppercase"
              />
            </label>
            <label className="space-y-1 font-semibold text-forest">
              Expiry Date (YYYY-MM)
              <input
                pattern="(\d{4}-(0[1-9]|1[0-2]))?"
                placeholder="2028-06"
                value={p.expiryDate || ""}
                onChange={(e) => setP({ ...p, expiryDate: e.target.value })}
                className="w-full rounded-lg border border-sand px-3 py-2 text-sm font-normal"
              />
            </label>

            <label className="space-y-1 font-semibold text-forest">
              HSN Code
              <input
                maxLength={12}
                value={p.hsn || "3004"}
                onChange={(e) => setP({ ...p, hsn: e.target.value })}
                className="w-full rounded-lg border border-sand px-3 py-2 text-sm font-normal"
              />
            </label>
            <label className="space-y-1 font-semibold text-forest">
              GST Rate %
              <select
                value={p.gstRate ?? 12}
                onChange={(e) => setP({ ...p, gstRate: Number(e.target.value) })}
                className="w-full rounded-lg border border-sand bg-white px-3 py-2 text-sm font-normal"
              >
                {GST_RATES.map((r) => (
                  <option key={r} value={r}>{r}% GST</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 font-semibold text-forest">
              Low-Stock Alert Threshold
              <input
                type="number"
                min="0"
                value={p.lowStockAt ?? 10}
                onChange={(e) => setP({ ...p, lowStockAt: e.target.value })}
                className="w-full rounded-lg border border-sand px-3 py-2 text-sm font-normal"
              />
            </label>

            {hospitalMode && (
              <>
                <label className="space-y-1 font-semibold text-forest">
                  PTR (Price to Retailer ₹)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={p.ptr ?? ""}
                    onChange={(e) => setP({ ...p, ptr: e.target.value })}
                    className="w-full rounded-lg border border-sand px-3 py-2 text-sm font-normal"
                  />
                </label>
                <label className="space-y-1 font-semibold text-forest">
                  PTC (Price to Consumer ₹)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={p.ptc ?? ""}
                    onChange={(e) => setP({ ...p, ptc: e.target.value })}
                    className="w-full rounded-lg border border-sand px-3 py-2 text-sm font-normal"
                  />
                </label>
              </>
            )}

            <label className="space-y-1 font-semibold text-forest">
              GTIN / Barcode (Optional H2)
              <input
                maxLength={32}
                value={p.gtin || ""}
                onChange={(e) => setP({ ...p, gtin: e.target.value })}
                className="w-full rounded-lg border border-sand px-3 py-2 text-sm font-normal"
              />
            </label>

            <label className="space-y-1 font-semibold text-forest sm:col-span-2">
              Storage Instructions / Safety Note
              <input
                maxLength={240}
                value={p.storageInfo || ""}
                onChange={(e) => setP({ ...p, storageInfo: e.target.value })}
                placeholder="Store below 30°C in a cool, dry place."
                className="w-full rounded-lg border border-sand px-3 py-2 text-sm font-normal"
              />
            </label>

            <div className="space-y-1 sm:col-span-2 lg:col-span-3">
              <div className="font-semibold text-forest">Product Image (Optional)</div>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  value={p.imageUrl || ""}
                  onChange={(e) => setP({ ...p, imageUrl: e.target.value })}
                  placeholder="https://... or upload below"
                  className="flex-1 min-w-[200px] rounded-lg border border-sand px-3 py-2 text-sm font-normal"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-forest bg-ivory px-3 py-2 text-xs font-semibold text-forest hover:bg-cream">
                  <Upload className="h-3.5 w-3.5" />
                  {uploading ? "Uploading..." : "Upload Photo"}
                  <input type="file" accept=".jpg,.jpeg,.png,.webp" className="hidden" onChange={handleImageUpload} />
                </label>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 font-semibold text-forest sm:col-span-2">
              <input
                type="checkbox"
                checked={p.active !== false}
                onChange={(e) => setP({ ...p, active: e.target.checked })}
                className="h-4 w-4 accent-forest"
              />
              Visible on Storefront &amp; Public Stock List
            </label>

            <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3 pt-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-xl border border-sand px-4 py-2 text-sm font-semibold hover:bg-cream"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={priceAboveMrp}
                className="rounded-xl bg-forest px-6 py-2 text-sm font-semibold text-white hover:bg-forest-light disabled:opacity-50"
              >
                Save Product
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Products Table */}
      <div className="overflow-x-auto rounded-2xl border border-sand bg-white shadow-xs">
        <table className="min-w-full divide-y divide-sand text-left text-xs sm:text-sm">
          <thead className="bg-ivory text-[11px] font-semibold uppercase tracking-wide text-forest">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Schedule</th>
              <th className="px-4 py-3 text-right">MRP / Price</th>
              <th className="px-4 py-3 text-right">Stock</th>
              <th className="px-4 py-3">Batch / Expiry</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand/60">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-muted">
                  No products found. Click &ldquo;Add Product&rdquo; or &ldquo;Load Sample Demo Products&rdquo;.
                </td>
              </tr>
            ) : (
              filtered.map((x) => {
                const expired = isExpired(x.expiryDate);
                const nearExp = !expired && isNearExpiry(x.expiryDate, 3);
                const low = x.stock < (x.lowStockAt || 10);
                return (
                  <tr key={x._id} className={`hover:bg-ivory/70 ${x.active === false ? "opacity-60" : ""}`}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-forest">{x.name}</div>
                      <div className="text-[11px] text-muted">
                        {x.category}{x.genericName ? ` · ${x.genericName}` : ""}{x.active === false ? " · (Hidden)" : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <ScheduleBadge schedule={x.schedule || (x.rx ? "H" : "OTC")} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="font-bold text-forest">₹{Number(x.price).toFixed(2)}</div>
                      {Number(x.mrp) > Number(x.price) && (
                        <div className="text-[11px] text-muted line-through">₹{Number(x.mrp).toFixed(2)}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                          x.stock <= 0
                            ? "bg-red-100 text-red-800"
                            : low
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-50 text-emerald-800"
                        }`}
                      >
                        {x.stock}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div>{x.batchNo || "—"}</div>
                      <div
                        className={
                          expired
                            ? "font-bold text-red-700"
                            : nearExp
                              ? "font-semibold text-amber-700"
                              : "text-muted"
                        }
                      >
                        {x.expiryDate || "—"}{expired ? " (EXPIRED)" : nearExp ? " (Near Exp)" : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setP({ ...BLANK, ...x });
                          setFormOpen(true);
                        }}
                        className="mr-1 inline-flex items-center rounded-lg border border-sand p-1.5 text-forest hover:bg-cream"
                        title="Edit"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          confirm(`Delete "${x.name}"?`) &&
                          post("products", { _id: x._id, remove: true }, "Product deleted")
                        }
                        className="inline-flex items-center rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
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
  );
}
