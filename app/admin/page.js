"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, ReceiptIndianRupee, RefreshCw } from "lucide-react";
import AdminShell from "../components/admin/AdminShell";
import OverviewTab from "../components/admin/OverviewTab";

export default function AdminDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [settings, setSettings] = useState({});
  const [h1Entries, setH1Entries] = useState([]);
  const [grievances, setGrievances] = useState([]);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const keys = ["products", "orders", "purchases", "settings", "h1", "grievances"];
      const resps = await Promise.all(keys.map((k) => fetch(`/api/admin/${k}`)));
      if (resps.some((r) => r.status === 401)) {
        location.href = "/admin/login";
        return;
      }
      const [pr, or, pb, st, h1, gr] = await Promise.all(resps.map((r) => r.json()));
      if (Array.isArray(pr)) setProducts(pr);
      if (Array.isArray(or)) setOrders(or);
      if (Array.isArray(pb)) setPurchases(pb);
      if (st && !st.error) setSettings(st);
      if (Array.isArray(h1)) setH1Entries(h1);
      if (Array.isArray(gr)) setGrievances(gr);
    } catch {
      setMsg("Network error while loading dashboard.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function post(path, body, okText) {
    const r = await fetch(`/api/admin/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (r.ok) {
      setMsg(okText);
      await load();
    }
  }

  return (
    <AdminShell
      title="Dashboard"
      subtitle={`${settings.storeName || "Muniya Medical Store"} · ERP Overview`}
      actions={
        <>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-800 hover:bg-gray-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
          <Link
            href="/admin/products/new"
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-50"
          >
            <Plus className="h-3.5 w-3.5" /> Add Product
          </Link>
          <Link
            href="/admin/counter-sale"
            className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-3.5 py-2 text-xs font-semibold text-white hover:bg-forest-light"
          >
            <ReceiptIndianRupee className="h-3.5 w-3.5" /> New Counter Sale
          </Link>
        </>
      }
    >
      {msg && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          {msg}
        </div>
      )}
      <OverviewTab
        products={products}
        orders={orders}
        purchases={purchases}
        settings={settings}
        h1Entries={h1Entries}
        grievances={grievances}
        onNavigate={(tab) => {
          const map = {
            orders: "/admin/orders",
            products: "/admin/products",
            h1: "/admin/h1",
            grievances: "/admin/grievances",
          };
          router.push(map[tab] || "/admin");
        }}
        onMarkStockVerified={() => post("stock-verified", {}, "Stock marked verified today.")}
        onSeedDemo={() => post("seed-demo", {}, "Sample demo products loaded.")}
      />
    </AdminShell>
  );
}
