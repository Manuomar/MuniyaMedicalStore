"use client";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import ScheduleBadge from "../components/ScheduleBadge";
import Pagination from "../components/admin/Pagination";

export default function StockTable({ products = [], hospitalMode = false }) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return products.filter(
      (p) =>
        !s ||
        `${p.name} ${p.genericName || ""} ${p.manufacturer || ""} ${p.category || ""}`
          .toLowerCase()
          .includes(s)
    );
  }, [products, q]);
  const pageRows = rows.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm text-muted">
          Showing <strong className="text-forest">{rows.length}</strong> of {products.length} listed items
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Filter medicine, salt, manufacturer..."
            className="w-full rounded-xl border border-sand bg-white py-2 pl-9 pr-3 text-sm"
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-sand bg-white">
        <table className="min-w-full divide-y divide-sand text-left text-xs sm:text-sm">
          <thead className="bg-ivory text-[11px] font-semibold uppercase tracking-wide text-forest">
            <tr>
              <th className="px-4 py-3">Medicine / Brand</th>
              <th className="px-4 py-3">Generic / Salt</th>
              <th className="px-4 py-3">Manufacturer</th>
              <th className="px-4 py-3">Schedule</th>
              <th className="px-4 py-3 text-right">MRP</th>
              {hospitalMode && (
                <>
                  <th className="px-4 py-3 text-right">PTR</th>
                  <th className="px-4 py-3 text-right">PTC</th>
                </>
              )}
              <th className="px-4 py-3 text-right">Stock</th>
              <th className="px-4 py-3">Batch / Expiry</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand/60">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={hospitalMode ? 9 : 7}
                  className="px-4 py-8 text-center text-muted"
                >
                  No medicine records found.
                </td>
              </tr>
            ) : (
              pageRows.map((p) => (
                <tr key={p._id} className="hover:bg-ivory/70">
                  <td className="px-4 py-3 font-medium text-forest">
                    {p.name}
                    {p.packSize && (
                      <div className="text-[11px] font-normal text-muted">{p.packSize}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted">{p.genericName || "—"}</td>
                  <td className="px-4 py-3 text-muted">{p.manufacturer || "—"}</td>
                  <td className="px-4 py-3">
                    <ScheduleBadge schedule={p.schedule || (p.rx ? "H" : "OTC")} />
                  </td>
                  <td className="px-4 py-3 text-right font-medium">
                    ₹{Number(p.mrp ?? p.price).toFixed(2)}
                  </td>
                  {hospitalMode && (
                    <>
                      <td className="px-4 py-3 text-right text-muted">
                        {p.ptr !== null && p.ptr !== undefined ? `₹${Number(p.ptr).toFixed(2)}` : "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-forest">
                        ₹{Number(p.ptc ?? p.price).toFixed(2)}
                      </td>
                    </>
                  )}
                  <td className="px-4 py-3 text-right">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                        p.stock > 0
                          ? "bg-emerald-50 text-emerald-800"
                          : "bg-red-50 text-red-700"
                      }`}
                    >
                      {p.stock > 0 ? `${p.stock} Avail.` : "Out"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted">
                    {p.batchNo || "—"}
                    {p.expiryDate ? ` · ${p.expiryDate}` : ""}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        <Pagination
          total={rows.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(n) => {
            setPageSize(n);
            setPage(1);
          }}
        />
      </div>
    </div>
  );
}
