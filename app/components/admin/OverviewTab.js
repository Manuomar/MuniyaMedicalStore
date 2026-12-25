"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  Package,
  Clock,
  ShieldCheck,
  ArrowRight,
  Calendar,
} from "lucide-react";
import { daysSince, formatDateIN, formatINR, isExpired, isNearExpiry } from "../../../lib/validate";

const STATUS_META = [
  { key: "Pending", color: "bg-amber-500" },
  { key: "Awaiting Rx", color: "bg-orange-500" },
  { key: "Processing", color: "bg-blue-600" },
  { key: "Out for Delivery", color: "bg-indigo-600" },
  { key: "Delivered", color: "bg-emerald-600" },
  { key: "Cancelled", color: "bg-gray-400" },
];

export default function OverviewTab({
  products = [],
  orders = [],
  purchases = [],
  settings = {},
  h1Entries = [],
  grievances = [],
  onNavigate,
  onMarkStockVerified,
  onSeedDemo,
}) {
  const [chartPeriod, setChartPeriod] = useState("daily"); // "daily" | "weekly" | "monthly"
  const [payPeriod, setPayPeriod] = useState("daily"); // "daily" | "weekly" | "monthly" | "all"
  const [channelView, setChannelView] = useState("ALL"); // "ALL" | "ONLINE" | "POS"
  const todayISO = useMemo(() => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }, []);
  const [dayFrom, setDayFrom] = useState(todayISO);
  const [dayTo, setDayTo] = useState(todayISO);

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status !== "Cancelled"),
    [orders]
  );

  const channelOrders = useMemo(() => {
    if (channelView === "POS") return activeOrders.filter((o) => o.source === "POS");
    if (channelView === "ONLINE") return activeOrders.filter((o) => (o.source || "ONLINE") !== "POS");
    return activeOrders;
  }, [activeOrders, channelView]);

  // Daily / Weekly / Monthly / All Sales Summary (Marg ERP style!)
  const salesSummary = useMemo(() => {
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startWeek = new Date(startToday);
    startWeek.setDate(startWeek.getDate() - 6);
    const startMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const calc = (list) => ({
      total: list.reduce((s, o) => s + Number(o.total || 0), 0),
      count: list.length,
      pos: list.filter((o) => o.source === "POS").reduce((s, o) => s + Number(o.total || 0), 0),
      posCount: list.filter((o) => o.source === "POS").length,
      online: list.filter((o) => o.source !== "POS").reduce((s, o) => s + Number(o.total || 0), 0),
      onlineCount: list.filter((o) => o.source !== "POS").length,
      cash: list.filter((o) => (o.paymentMethod || "COD") === "Cash").reduce((s, o) => s + Number(o.total || 0), 0),
      cashCount: list.filter((o) => (o.paymentMethod || "COD") === "Cash").length,
      upi: list.filter((o) => (o.paymentMethod || "COD") === "UPI").reduce((s, o) => s + Number(o.total || 0), 0),
      upiCount: list.filter((o) => (o.paymentMethod || "COD") === "UPI").length,
      card: list.filter((o) => (o.paymentMethod || "COD") === "Card").reduce((s, o) => s + Number(o.total || 0), 0),
      cardCount: list.filter((o) => (o.paymentMethod || "COD") === "Card").length,
      codPending: list
        .filter((o) => (o.paymentStatus || (o.source === "POS" ? "Paid" : "Pending")) !== "Paid")
        .reduce((s, o) => s + Number(o.total || 0), 0),
      codPendingCount: list.filter(
        (o) => (o.paymentStatus || (o.source === "POS" ? "Paid" : "Pending")) !== "Paid"
      ).length,
    });

    return {
      daily: calc(channelOrders.filter((o) => new Date(o.createdAt) >= startToday)),
      weekly: calc(channelOrders.filter((o) => new Date(o.createdAt) >= startWeek)),
      monthly: calc(channelOrders.filter((o) => new Date(o.createdAt) >= startMonth)),
      all: calc(channelOrders),
    };
  }, [channelOrders]);

  // Always keep combined totals for the Channel & Payment Reconciliation card
  const allSalesSummary = useMemo(() => {
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startWeek = new Date(startToday);
    startWeek.setDate(startWeek.getDate() - 6);
    const startMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const calc = (list) => ({
      total: list.reduce((s, o) => s + Number(o.total || 0), 0),
      count: list.length,
      pos: list.filter((o) => o.source === "POS").reduce((s, o) => s + Number(o.total || 0), 0),
      posCount: list.filter((o) => o.source === "POS").length,
      online: list.filter((o) => o.source !== "POS").reduce((s, o) => s + Number(o.total || 0), 0),
      onlineCount: list.filter((o) => o.source !== "POS").length,
      cash: list.filter((o) => (o.paymentMethod || "COD") === "Cash").reduce((s, o) => s + Number(o.total || 0), 0),
      cashCount: list.filter((o) => (o.paymentMethod || "COD") === "Cash").length,
      upi: list.filter((o) => (o.paymentMethod || "COD") === "UPI").reduce((s, o) => s + Number(o.total || 0), 0),
      upiCount: list.filter((o) => (o.paymentMethod || "COD") === "UPI").length,
      card: list.filter((o) => (o.paymentMethod || "COD") === "Card").reduce((s, o) => s + Number(o.total || 0), 0),
      cardCount: list.filter((o) => (o.paymentMethod || "COD") === "Card").length,
      codPending: list
        .filter((o) => (o.paymentStatus || (o.source === "POS" ? "Paid" : "Pending")) !== "Paid")
        .reduce((s, o) => s + Number(o.total || 0), 0),
      codPendingCount: list.filter(
        (o) => (o.paymentStatus || (o.source === "POS" ? "Paid" : "Pending")) !== "Paid"
      ).length,
    });
    return {
      daily: calc(activeOrders.filter((o) => new Date(o.createdAt) >= startToday)),
      weekly: calc(activeOrders.filter((o) => new Date(o.createdAt) >= startWeek)),
      monthly: calc(activeOrders.filter((o) => new Date(o.createdAt) >= startMonth)),
      all: calc(activeOrders),
    };
  }, [activeOrders]);

  // Date-specific Day-Book (Buy + Sale reconciliation for any single date or range)
  const dayBook = useMemo(() => {
    const fromDt = dayFrom ? new Date(`${dayFrom}T00:00:00+05:30`) : null;
    const toDt = dayTo ? new Date(`${dayTo}T23:59:59.999+05:30`) : null;

    const salesList = activeOrders.filter((o) => {
      const t = new Date(o.createdAt);
      if (fromDt && t < fromDt) return false;
      if (toDt && t > toDt) return false;
      return true;
    });

    const buyList = purchases.filter((b) => {
      const d = String(b.billDate || "");
      if (dayFrom && d < dayFrom) return false;
      if (dayTo && d > dayTo) return false;
      return true;
    });

    const sales = salesList.reduce((s, o) => s + Number(o.total || 0), 0);
    const pos = salesList.filter((o) => o.source === "POS").reduce((s, o) => s + Number(o.total || 0), 0);
    const online = salesList.filter((o) => (o.source || "ONLINE") !== "POS").reduce((s, o) => s + Number(o.total || 0), 0);
    const cash = salesList.filter((o) => (o.paymentMethod || "COD") === "Cash").reduce((s, o) => s + Number(o.total || 0), 0);
    const upi = salesList.filter((o) => (o.paymentMethod || "COD") === "UPI").reduce((s, o) => s + Number(o.total || 0), 0);
    const buyTotal = buyList.reduce((s, b) => s + Number(b.total || 0), 0);
    const buyPaid = buyList.reduce((s, b) => s + Number(b.paidAmount || 0), 0);

    return {
      sales,
      salesCount: salesList.length,
      pos,
      online,
      cash,
      upi,
      buyTotal,
      buyPaid,
      buyCount: buyList.length,
      net: sales - buyTotal,
    };
  }, [activeOrders, purchases, dayFrom, dayTo]);

  // Dynamic Chart Series based on selected period AND channel filter
  const chartSeries = useMemo(() => {
    const now = new Date();
    if (chartPeriod === "daily") {
      return Array.from({ length: 7 }, (_, idx) => {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - idx));
        const next = new Date(d);
        next.setDate(next.getDate() + 1);
        const list = channelOrders.filter((o) => {
          const t = new Date(o.createdAt);
          return t >= d && t < next;
        });
        return {
          label: d.toLocaleDateString("en-IN", { weekday: "short" }),
          sub: d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
          count: list.length,
          revenue: list.reduce((s, o) => s + Number(o.total || 0), 0),
        };
      });
    }
    if (chartPeriod === "weekly") {
      return Array.from({ length: 4 }, (_, idx) => {
        const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (3 - idx) * 7 + 1);
        const start = new Date(end);
        start.setDate(start.getDate() - 7);
        const list = channelOrders.filter((o) => {
          const t = new Date(o.createdAt);
          return t >= start && t < end;
        });
        return {
          label: `Wk ${idx + 1}`,
          sub: start.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
          count: list.length,
          revenue: list.reduce((s, o) => s + Number(o.total || 0), 0),
        };
      });
    }
    // Monthly (last 6 months)
    return Array.from({ length: 6 }, (_, idx) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - idx), 1);
      const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
      const list = channelOrders.filter((o) => {
        const t = new Date(o.createdAt);
        return t >= d && t < next;
      });
      return {
        label: d.toLocaleDateString("en-IN", { month: "short" }),
        sub: String(d.getFullYear()).slice(-2),
        count: list.length,
        revenue: list.reduce((s, o) => s + Number(o.total || 0), 0),
      };
    });
  }, [channelOrders, chartPeriod]);

  const maxRev = Math.max(100, ...chartSeries.map((d) => d.revenue));
  const totalOrders = orders.length || 1;

  const awaitingRx = orders.filter(
    (o) => o.rxRequired && o.rxStatus === "Pending" && o.status !== "Cancelled"
  ).length;
  const pendingOrders = orders.filter(
    (o) => o.status === "Pending" || o.status === "Awaiting Rx"
  ).length;
  const outOfStock = products.filter((x) => x.stock <= 0).length;
  const lowStock = products.filter((x) => x.stock > 0 && x.stock < (x.lowStockAt || 10)).length;
  const expiryAlerts = products.filter(
    (x) => isExpired(x.expiryDate) || isNearExpiry(x.expiryDate, 3)
  ).length;
  const healthyStock = Math.max(0, products.length - outOfStock - lowStock);
  const openGrievances = grievances.filter((g) => g.status !== "Resolved").length;

  const stockDays = daysSince(settings.stockLastUpdatedAt);
  const stockOk = stockDays !== null && stockDays <= 7;

  const categories = useMemo(() => {
    const map = new Map();
    for (const p of products) {
      const k = p.category || "Other";
      map.set(k, (map.get(k) || 0) + 1);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [products]);
  const maxCat = Math.max(1, ...categories.map(([, c]) => c));

  return (
    <div className="space-y-6">
      {/* UP FSDA 7-Day Stock Compliance Card */}
      <div
        className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 shadow-xs sm:p-5 ${
          stockOk
            ? "border-emerald-200 bg-gradient-to-r from-mint-soft via-white to-emerald-50/70 text-emerald-950"
            : "border-amber-300 bg-gradient-to-r from-amber-50 via-white to-orange-50/70 text-amber-950"
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-xs ${
              stockOk ? "bg-emerald-600" : "bg-amber-500"
            }`}
          >
            {stockOk ? <CheckCircle2 className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
          </div>
          <div className="space-y-0.5">
            <div className="text-sm font-bold">
              UP FSDA Weekly Stock Update Status (FSDA/OC/2026-27/3208)
            </div>
            <p className="text-xs opacity-90">
              Last Updated:{" "}
              <strong>{settings.stockLastUpdatedAt ? formatDateIN(settings.stockLastUpdatedAt, true) : "Not yet marked"}</strong>
              {stockDays !== null && ` (${stockDays === 0 ? "today" : `${stockDays} day(s) ago`})`}.
              Stock must be refreshed or verified at least once every 7 days.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onMarkStockVerified}
          className="rounded-full bg-forest px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-forest-light"
        >
          Mark Stock Verified Today
        </button>
      </div>

      {/* Sales Channel Filter Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold text-gray-500">
          Showing:{" "}
          <span className="font-bold text-gray-900">
            {channelView === "ALL" ? "Total Sales (Online + Counter POS)" : channelView === "ONLINE" ? "Online Orders Only" : "Counter Sales (POS) Only"}
          </span>
        </div>
        <div className="inline-flex rounded-full border border-gray-200 bg-white p-1 text-xs font-semibold shadow-xs">
          {[
            { id: "ALL", label: "Total Sales" },
            { id: "ONLINE", label: "Online Only" },
            { id: "POS", label: "Counter (POS)" },
          ].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setChannelView(c.id)}
              className={`rounded-full px-3.5 py-1.5 transition ${
                channelView === c.id ? "bg-forest text-white shadow-xs" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Daily / Weekly / Monthly / All-Time Sales Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          {
            key: "daily",
            title: "Today's Sales",
            data: salesSummary.daily,
            icon: Calendar,
            tint: "from-mint-soft/90 via-white to-white",
            badge: "bg-forest text-white",
          },
          {
            key: "weekly",
            title: "This Week (7d)",
            data: salesSummary.weekly,
            icon: TrendingUp,
            tint: "from-sky-50/90 via-white to-white",
            badge: "bg-sky-600 text-white",
          },
          {
            key: "monthly",
            title: "This Month",
            data: salesSummary.monthly,
            icon: TrendingUp,
            tint: "from-emerald-50/90 via-white to-white",
            badge: "bg-emerald-600 text-white",
          },
          {
            key: "all",
            title: "All-Time Sales",
            data: salesSummary.all,
            icon: TrendingUp,
            tint: "from-amber-50/90 via-white to-white",
            badge: "bg-amber-600 text-white",
          },
        ].map(({ key, title, data, icon: Icon, tint, badge }) => (
          <div
            key={key}
            className={`card-lift relative overflow-hidden rounded-2xl border border-gray-200/80 bg-gradient-to-br ${tint} p-5 shadow-xs`}
          >
            <Icon
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-3 -right-3 h-20 w-20 -rotate-12 text-forest/[0.04]"
            />
            <div className="relative flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                {title}
              </span>
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-xs ${badge}`}>
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <div className="relative mt-2.5 text-2xl font-extrabold tracking-tight text-gray-900 tabular-nums sm:text-[26px]">
              {formatINR(data.total)}
            </div>
            <div className="relative mt-1.5 flex flex-wrap gap-x-2 text-[11px] font-medium text-gray-500 tabular-nums">
              <span><strong className="text-gray-800">{data.count}</strong> bill{data.count !== 1 ? "s" : ""}</span>
              <span>·</span>
              <span>POS {formatINR(data.pos)}</span>
              <span>·</span>
              <span>Web {formatINR(data.online)}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Date-Specific Buy & Sale Tracker (Day-Book) */}
      <section className="space-y-4 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-gray-900">Date-Wise Buy &amp; Sale Tracker (Day-Book)</h2>
            <p className="text-[11px] text-gray-500">Pick any single date or range to compare Sales vs Stock Purchases</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => { setDayFrom(todayISO); setDayTo(todayISO); }}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${dayFrom === todayISO && dayTo === todayISO ? "border-forest bg-forest text-white" : "border-gray-200 text-gray-700 hover:bg-gray-50"}`}
            >
              Today
            </button>
            <input
              type="date"
              aria-label="Day-book from date"
              value={dayFrom}
              onChange={(e) => {
                const v = e.target.value;
                setDayFrom(v);
                if (v && dayTo && v > dayTo) setDayTo(v);
              }}
              className="rounded-lg border border-gray-200 px-2 py-1 text-xs"
            />
            <span className="text-gray-400">to</span>
            <input
              type="date"
              aria-label="Day-book to date"
              value={dayTo}
              onChange={(e) => setDayTo(e.target.value)}
              className="rounded-lg border border-gray-200 px-2 py-1 text-xs"
            />
            {(dayFrom || dayTo) && (
              <button
                type="button"
                onClick={() => { setDayFrom(""); setDayTo(""); }}
                className="rounded-md px-2 py-1 text-[11px] font-semibold text-gray-500 hover:bg-gray-100 hover:text-gray-900"
              >
                All
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
            <div className="text-[11px] font-medium text-emerald-800">Sales (Total)</div>
            <div className="mt-1 text-lg font-bold text-emerald-950 tabular-nums">{formatINR(dayBook.sales)}</div>
            <div className="text-[10px] text-emerald-700 tabular-nums">{dayBook.salesCount} bill(s) · POS {formatINR(dayBook.pos)} · Web {formatINR(dayBook.online)}</div>
          </div>
          <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-3">
            <div className="text-[11px] font-medium text-indigo-800">Cash / UPI Received</div>
            <div className="mt-1 text-sm font-bold text-indigo-950 tabular-nums">Cash {formatINR(dayBook.cash)}</div>
            <div className="text-sm font-bold text-indigo-900 tabular-nums">UPI {formatINR(dayBook.upi)}</div>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
            <div className="text-[11px] font-medium text-amber-800">Stock Purchased (Buy)</div>
            <div className="mt-1 text-lg font-bold text-amber-950 tabular-nums">{formatINR(dayBook.buyTotal)}</div>
            <div className="text-[10px] text-amber-700 tabular-nums">{dayBook.buyCount} bill(s) · Paid {formatINR(dayBook.buyPaid)}</div>
          </div>
          <div className={`rounded-lg border p-3 ${dayBook.net >= 0 ? "border-sky-200 bg-sky-50/50" : "border-rose-200 bg-rose-50/50"}`}>
            <div className="text-[11px] font-medium text-gray-700">Net (Sales − Buy)</div>
            <div className={`mt-1 text-lg font-bold tabular-nums ${dayBook.net >= 0 ? "text-sky-950" : "text-rose-900"}`}>{formatINR(dayBook.net)}</div>
            <div className="text-[10px] text-gray-600">For selected date range</div>
          </div>
        </div>
      </section>

      {/* Channel & Payment Collection Breakdown */}
      {(() => {
        const cur = allSalesSummary[payPeriod] || allSalesSummary.all;
        const denom = cur.total || 1;
        return (
          <section className="rounded-xl border border-gray-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-gray-900">Channel &amp; Payment Collection</h2>
                <p className="text-[11px] text-gray-500">Reconcile Counter Cash drawer, UPI settlements, Card, and Pending COD</p>
              </div>
              <div className="inline-flex rounded-lg bg-gray-100 p-1 text-[11px] font-semibold">
                {[
                  { id: "daily", label: "Today" },
                  { id: "weekly", label: "7 Days" },
                  { id: "monthly", label: "Month" },
                  { id: "all", label: "All Time" },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPayPeriod(t.id)}
                    className={`rounded-md px-2.5 py-1 transition ${
                      payPeriod === t.id ? "bg-forest text-white" : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold tabular-nums">
                <span className="text-purple-800">Counter (POS): {formatINR(cur.pos)} ({cur.posCount})</span>
                <span className="text-sky-800">Online: {formatINR(cur.online)} ({cur.onlineCount})</span>
              </div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-gray-100">
                {cur.total > 0 && (
                  <>
                    <div style={{ width: `${(cur.pos / denom) * 100}%` }} className="bg-purple-600" />
                    <div style={{ width: `${(cur.online / denom) * 100}%` }} className="bg-sky-600" />
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                <div className="text-[11px] font-medium text-emerald-800">Cash Collected</div>
                <div className="mt-1 text-lg font-bold text-emerald-950 tabular-nums">{formatINR(cur.cash)}</div>
                <div className="text-[10px] text-emerald-700">{cur.cashCount} bill{cur.cashCount !== 1 ? "s" : ""}</div>
              </div>
              <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-3">
                <div className="text-[11px] font-medium text-indigo-800">UPI Collected</div>
                <div className="mt-1 text-lg font-bold text-indigo-950 tabular-nums">{formatINR(cur.upi)}</div>
                <div className="text-[10px] text-indigo-700">{cur.upiCount} bill{cur.upiCount !== 1 ? "s" : ""}</div>
              </div>
              <div className="rounded-lg border border-sky-200 bg-sky-50/50 p-3">
                <div className="text-[11px] font-medium text-sky-800">Card Collected</div>
                <div className="mt-1 text-lg font-bold text-sky-950 tabular-nums">{formatINR(cur.card)}</div>
                <div className="text-[10px] text-sky-700">{cur.cardCount} bill{cur.cardCount !== 1 ? "s" : ""}</div>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
                <div className="text-[11px] font-medium text-amber-800">Unpaid / COD Pending</div>
                <div className="mt-1 text-lg font-bold text-amber-950 tabular-nums">{formatINR(cur.codPending)}</div>
                <div className="text-[10px] text-amber-700">{cur.codPendingCount} order{cur.codPendingCount !== 1 ? "s" : ""}</div>
              </div>
            </div>
          </section>
        );
      })()}

      {/* Operational Alerts Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <button type="button" onClick={() => onNavigate("orders")} className="rounded-xl border border-gray-200 bg-white p-4 text-left hover:border-forest">
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>Pending / Rx Queue</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{pendingOrders}</div>
          <div className="text-[11px] font-medium text-amber-700">{awaitingRx} awaiting Rx check</div>
        </button>

        <button type="button" onClick={() => onNavigate("products")} className="rounded-xl border border-gray-200 bg-white p-4 text-left hover:border-forest">
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>Catalog &amp; Stock</span>
            <Package className="h-4 w-4 text-forest" />
          </div>
          <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{products.length}</div>
          <div className="text-[11px] text-gray-500">{lowStock} low · {outOfStock} out of stock</div>
        </button>

        <button type="button" onClick={() => onNavigate("products")} className="rounded-xl border border-gray-200 bg-white p-4 text-left hover:border-forest">
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>Expiry Alerts (≤3 mo)</span>
            <AlertTriangle className={`h-4 w-4 ${expiryAlerts > 0 ? "text-red-600" : "text-emerald-600"}`} />
          </div>
          <div className={`mt-1 text-xl font-bold tabular-nums ${expiryAlerts > 0 ? "text-red-700" : "text-gray-900"}`}>{expiryAlerts}</div>
          <div className="text-[11px] text-gray-500">Check near-expiry batches</div>
        </button>

        <button type="button" onClick={() => onNavigate("grievances")} className="rounded-xl border border-gray-200 bg-white p-4 text-left hover:border-forest">
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>Open Grievances</span>
            <ShieldCheck className="h-4 w-4 text-forest" />
          </div>
          <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{openGrievances}</div>
          <div className="text-[11px] text-gray-500">H1 Register: {h1Entries.length} entries</div>
        </button>
      </div>

      {/* Interactive Charts Grid */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="rounded-xl border border-gray-200 bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-gray-900">Sales Trend</h2>
              <p className="text-[11px] text-gray-500">
                {channelView === "ALL" ? "Combined Online + Counter (POS)" : channelView === "ONLINE" ? "Online Orders Only" : "Counter Sales (POS) Only"}, excluding cancelled
              </p>
            </div>
            <div className="inline-flex rounded-lg bg-gray-100 p-1 text-[11px] font-semibold">
              {[
                { id: "daily", label: "Daily" },
                { id: "weekly", label: "Weekly" },
                { id: "monthly", label: "Monthly" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setChartPeriod(t.id)}
                  className={`rounded-md px-2.5 py-1 transition ${
                    chartPeriod === t.id ? "bg-forest text-white" : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 flex h-44 items-end gap-3 border-b border-gray-200 pb-2">
            {chartSeries.map((d) => {
              const pct = Math.max(d.revenue > 0 ? 10 : 2, Math.round((d.revenue / maxRev) * 100));
              return (
                <div
                  key={`${d.label}-${d.sub}`}
                  className="group relative flex h-full flex-1 flex-col items-center justify-end"
                >
                  <div className="pointer-events-none absolute -top-9 z-10 hidden whitespace-nowrap rounded-md bg-gray-900 px-2 py-1 text-[10px] font-medium text-white shadow group-hover:block tabular-nums">
                    {formatINR(d.revenue)} · {d.count} bill{d.count !== 1 ? "s" : ""}
                  </div>
                  <div
                    style={{ height: `${pct}%` }}
                    className={`w-full max-w-[48px] rounded-t-md transition ${
                      d.revenue > 0 ? "bg-forest group-hover:bg-forest-light" : "bg-gray-100"
                    }`}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex gap-3 text-center text-[11px] font-medium text-gray-500">
            {chartSeries.map((d) => (
              <div key={`${d.label}-${d.sub}`} className="flex-1 truncate">
                <div>{d.label}</div>
                <div className="text-[10px] text-gray-400 tabular-nums">{d.sub}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-gray-900">Order Fulfillment Breakdown</h2>
              <p className="text-[11px] text-gray-500">{orders.length} total orders &amp; bills</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("orders")}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest hover:underline"
            >
              Manage <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="mt-5 space-y-3">
            {STATUS_META.map(({ key, color }) => {
              const count = orders.filter((o) => o.status === key).length;
              const pct = orders.length ? Math.round((count / totalOrders) * 100) : 0;
              return (
                <div key={key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-gray-700">{key}</span>
                    <span className="font-semibold text-gray-900 tabular-nums">
                      {count} <span className="font-normal text-gray-400">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
                    <div style={{ width: `${pct}%` }} className={`h-full rounded-full ${color}`} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Inventory Health + Categories */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="text-sm font-bold text-gray-900">Inventory Stock Health</h2>
          <div className="flex h-4 w-full overflow-hidden rounded-full bg-gray-100">
            {products.length > 0 && (
              <>
                <div style={{ width: `${(healthyStock / products.length) * 100}%` }} className="bg-emerald-600" />
                <div style={{ width: `${(lowStock / products.length) * 100}%` }} className="bg-amber-500" />
                <div style={{ width: `${(outOfStock / products.length) * 100}%` }} className="bg-red-600" />
              </>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="rounded-lg bg-emerald-50 p-2.5 text-emerald-900">
              <div className="text-base font-bold tabular-nums">{healthyStock}</div>
              <div>Healthy</div>
            </div>
            <div className="rounded-lg bg-amber-50 p-2.5 text-amber-900">
              <div className="text-base font-bold tabular-nums">{lowStock}</div>
              <div>Low Stock</div>
            </div>
            <div className="rounded-lg bg-red-50 p-2.5 text-red-900">
              <div className="text-base font-bold tabular-nums">{outOfStock}</div>
              <div>Out</div>
            </div>
          </div>
        </section>

        <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="text-sm font-bold text-gray-900">Top Categories</h2>
          {categories.length === 0 ? (
            <p className="text-xs text-gray-500">No products added yet.</p>
          ) : (
            <div className="space-y-2.5">
              {categories.map(([cat, count]) => (
                <div key={cat} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-gray-700">{cat}</span>
                    <span className="font-semibold text-gray-900 tabular-nums">{count}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
                    <div style={{ width: `${Math.round((count / maxCat) * 100)}%` }} className="h-full rounded-full bg-forest" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {products.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-gray-300 bg-gray-50 p-5">
          <div>
            <h3 className="text-base font-bold text-gray-900">Quick Start: Load Sample Demo Products</h3>
            <p className="text-xs text-gray-600">Insert 8 sample OTC/H/H1 products in one click to test the storefront.</p>
          </div>
          <button type="button" onClick={onSeedDemo} className="rounded-lg bg-forest px-5 py-2.5 text-xs font-semibold text-white hover:bg-forest-light">
            Load Demo Products
          </button>
        </div>
      )}

      {/* Recent Orders */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-gray-900">Recent Orders &amp; Counter Bills</h2>
          <button type="button" onClick={() => onNavigate("orders")} className="text-xs font-semibold text-forest hover:underline">
            View all ({orders.length}) →
          </button>
        </div>
        {orders.length === 0 ? (
          <p className="mt-3 text-xs text-gray-500">No orders placed yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-100 text-left text-xs">
              <thead className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="py-2 pr-3">Invoice</th>
                  <th className="py-2 pr-3">Channel</th>
                  <th className="py-2 pr-3">Customer</th>
                  <th className="py-2 pr-3">Payment</th>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {[...orders]
                  .sort((a, b) => {
                    const prio = { "Awaiting Rx": 0, Pending: 1, Processing: 2, "Out for Delivery": 3, Delivered: 4, Cancelled: 5 };
                    const pa = prio[a.status] ?? 9;
                    const pb = prio[b.status] ?? 9;
                    if (pa !== pb) return pa - pb;
                    return new Date(b.createdAt) - new Date(a.createdAt);
                  })
                  .slice(0, 6)
                  .map((o) => (
                  <tr key={o._id} className="hover:bg-gray-50">
                    <td className="py-2.5 pr-3 font-mono font-semibold text-forest">
                      <Link href={`/admin/orders/${o._id}`} className="hover:underline">
                        {o.invoiceNo || o._id.slice(-8)}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${o.source === "POS" ? "bg-purple-50 text-purple-800" : "bg-sky-50 text-sky-800"}`}>
                        {o.source === "POS" ? "POS" : "Online"}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-gray-700">{o.name}</td>
                    <td className="py-2.5 pr-3">
                      <span className="rounded border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-[10px] font-semibold text-gray-700">
                        {o.paymentMethod || "COD"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-gray-500">{formatDateIN(o.createdAt)}</td>
                    <td className="py-2.5 pr-3"><span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-800">{o.status}</span></td>
                    <td className="py-2.5 text-right font-bold text-gray-900 tabular-nums">{formatINR(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
