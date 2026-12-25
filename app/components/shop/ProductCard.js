"use client";
import { Plus, Minus } from "lucide-react";
import ScheduleBadge from "../ScheduleBadge";
import CategoryIcon from "../CategoryIcon";
import { SCHEDULES } from "../../../lib/constants";

export default function ProductCard({ product: p, qty, accepting, onSelect, onSetQty }) {
  const sch = p.schedule || (p.rx ? "H" : "OTC");
  const meta = SCHEDULES[sch] || SCHEDULES.OTC;
  const mrp = Number(p.mrp ?? p.price);
  const price = Number(p.price);
  const discount = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;

  return (
    <article className="card-lift group flex flex-col overflow-hidden rounded-xl border border-sand bg-white hover:border-forest/40">
      <button
        type="button"
        onClick={() => onSelect(p)}
        className="relative aspect-[5/4] w-full overflow-hidden border-b border-sand/60 bg-[#f6f8f7] p-3 text-left"
      >
        {p.imageUrl ? (
          <img
            src={p.imageUrl}
            alt={p.name}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-contain transition group-hover:scale-[1.02]"
          />
        ) : (
          <CategoryIcon category={p.category} className="h-9 w-9" />
        )}
        {/* Rule 65(22): Discount tag only on OTC items */}
        {discount > 0 && sch === "OTC" && (
          <span className="absolute left-2.5 top-2.5 rounded bg-emerald-700 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
            {discount}% OFF
          </span>
        )}
      </button>

      <div className="flex flex-1 flex-col p-3.5">
        <div className="mb-1.5 flex items-center justify-between gap-1">
          <ScheduleBadge schedule={sch} />
          <span className="max-w-[100px] truncate text-[10px] font-medium text-muted">
            {p.stock > 0 ? (p.stock < (p.lowStockAt || 10) ? `${p.stock} left` : "In stock") : "Out"}
          </span>
        </div>

        <button type="button" onClick={() => onSelect(p)} className="text-left">
          <h3 className="line-clamp-2 text-[13px] font-semibold leading-snug text-ink group-hover:text-forest sm:text-sm">
            {p.name}
          </h3>
        </button>

        <p className="mt-1 truncate text-[11px] text-muted">
          {[p.packSize, p.manufacturer].filter(Boolean).join(" · ") || p.category}
        </p>

        <div className="mt-auto flex items-end justify-between gap-2 pt-3.5">
          <div className="leading-tight">
            <div className="text-[15px] font-bold text-ink tabular-nums sm:text-base">
              ₹{price.toFixed(2)}
            </div>
            {mrp > price ? (
              <div className="text-[11px] text-muted line-through tabular-nums">
                MRP ₹{mrp.toFixed(2)}
              </div>
            ) : (
              <div className="text-[10px] text-muted">Incl. GST</div>
            )}
          </div>

          {!meta.onlineAllowed ? (
            <span className="rounded-md bg-rose-50 px-2 py-1.5 text-[10px] font-bold uppercase tracking-wide text-rose-800">
              In-Store
            </span>
          ) : p.stock <= 0 ? (
            <span className="rounded-md bg-stone-100 px-2 py-1.5 text-[10px] font-semibold text-stone-500">
              Out
            </span>
          ) : qty > 0 ? (
            <div className="flex items-center rounded-md bg-forest text-white">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => onSetQty(p._id, qty - 1, p.stock)}
                className="p-1.5 hover:bg-forest-light rounded-l-md"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[22px] text-center text-xs font-bold tabular-nums">{qty}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => onSetQty(p._id, qty + 1, p.stock)}
                className="p-1.5 hover:bg-forest-light rounded-r-md"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={!accepting}
              onClick={() => onSetQty(p._id, 1, p.stock)}
              className="rounded-md border border-forest bg-white px-3.5 py-1.5 text-xs font-bold text-forest transition hover:bg-forest hover:text-white disabled:opacity-50"
            >
              ADD
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
