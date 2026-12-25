"use client";
import { X } from "lucide-react";
import ScheduleBadge from "../ScheduleBadge";
import CategoryIcon from "../CategoryIcon";
import { SCHEDULES } from "../../../lib/constants";
import { formatINR } from "../../../lib/validate";

export default function ProductDetailModal({ product, accepting, onClose, onAdd }) {
  if (!product) return null;
  const sch = product.schedule || (product.rx ? "H" : "OTC");
  const canBuy = SCHEDULES[sch]?.onlineAllowed && product.stock > 0 && accepting;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <ScheduleBadge schedule={sch} showFull />
            <h3 className="pt-1 font-serif text-2xl font-bold text-forest">{product.name}</h3>
            {product.genericName && (
              <p className="text-sm text-muted">Composition: {product.genericName}</p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close product details"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted hover:bg-cream hover:text-forest"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="aspect-square rounded-2xl bg-ivory p-4">
            {product.imageUrl ? (
              <img
                src={product.imageUrl}
                alt={product.name}
                className="h-full w-full rounded-xl object-contain"
              />
            ) : (
              <CategoryIcon category={product.category} className="h-16 w-16" />
            )}
          </div>
          <div className="space-y-2.5 text-xs">
            <div className="rounded-xl bg-cream p-3">
              <div className="text-2xl font-bold text-forest">{formatINR(product.price)}</div>
              {Number(product.mrp) > Number(product.price) && (
                <div className="text-muted line-through">MRP {formatINR(product.mrp)}</div>
              )}
              <div className="text-[11px] text-muted">
                Inclusive of all taxes (GST {product.gstRate ?? 12}%)
              </div>
            </div>
            <dl className="space-y-1.5">
              <div className="flex justify-between gap-2 border-b border-sand/60 pb-1">
                <dt className="text-muted">Manufacturer</dt>
                <dd className="text-right font-medium">{product.manufacturer || "—"}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-sand/60 pb-1">
                <dt className="text-muted">Pack Size</dt>
                <dd className="font-medium">{product.packSize || "—"}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-sand/60 pb-1">
                <dt className="text-muted">Country of Origin</dt>
                <dd className="font-medium">{product.countryOfOrigin || "India"}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-sand/60 pb-1">
                <dt className="text-muted">HSN Code</dt>
                <dd className="font-medium">{product.hsn || "3004"}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-sand/60 pb-1">
                <dt className="text-muted">Batch / Expiry</dt>
                <dd className="font-medium">
                  {product.batchNo || "Verified on bill"} / {product.expiryDate || "—"}
                </dd>
              </div>
            </dl>
            {product.storageInfo && (
              <p className="rounded-lg bg-gold-soft/70 p-2 text-[11px] text-ink">
                <strong>Storage / Note:</strong> {product.storageInfo}
              </p>
            )}
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-sand px-4 py-2 text-sm font-semibold text-ink hover:bg-cream"
          >
            Close
          </button>
          {canBuy && (
            <button
              type="button"
              onClick={() => onAdd(product)}
              className="rounded-xl bg-forest px-5 py-2 text-sm font-semibold text-white hover:bg-forest-light"
            >
              Add to Cart
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
