"use client";
import { useEffect, useMemo, useState } from "react";
import { Search, ShoppingBag, AlertTriangle, Info, Pill, FileUp, X } from "lucide-react";
import SiteHeader from "./components/SiteHeader";
import SiteFooter from "./components/SiteFooter";
import { NotchHeroContainer } from "./components/NotchDecor";
import ProductCard from "./components/shop/ProductCard";
import ProductDetailModal from "./components/shop/ProductDetailModal";
import CartDrawer from "./components/shop/CartDrawer";
import RxUploadModal from "./components/shop/RxUploadModal";
import { CATEGORIES } from "../lib/constants";
import { formatINR } from "../lib/validate";

export default function Shop({
  products = [],
  settings,
  categories = [],
  customerEmail,
  dbError,
  initialCategory = "All",
  initialQuery = "",
  openRxOnLoad = false,
}) {
  const [cart, setCart] = useState({});
  const [q, setQ] = useState(initialQuery);
  const [appliedQuery, setAppliedQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [rxFilter, setRxFilter] = useState("All");
  const [sortBy, setSortBy] = useState("name");
  const [cartOpen, setCartOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [rxModalOpen, setRxModalOpen] = useState(openRxOnLoad);

  const [msg, setMsg] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);
  const [rxMsg, setRxMsg] = useState({ type: "", text: "" });
  const [rxBusy, setRxBusy] = useState(false);

  // Debounce search query (350ms) so rapid typing doesn't trigger unnecessary filtering/work
  useEffect(() => {
    const timer = setTimeout(() => {
      setAppliedQuery(q);
    }, 350);
    return () => clearTimeout(timer);
  }, [q]);

  const handleSearchNow = (val) => {
    const next = typeof val === "string" ? val : q;
    setQ(next);
    setAppliedQuery(next);
  };

  // Show all active store categories (DB-managed with constants fallback) even when catalog is empty
  const availableCategories = useMemo(() => {
    const base = categories.length > 0 ? categories : CATEGORIES;
    const fromProducts = products.map((p) => p.category).filter(Boolean);
    return ["All", ...new Set([...base, ...fromProducts])];
  }, [categories, products]);

  const filtered = useMemo(() => {
    const needle = appliedQuery.trim().toLowerCase();
    return products
      .filter((p) => {
        if (category !== "All" && p.category !== category) return false;
        const sch = p.schedule || (p.rx ? "H" : "OTC");
        if (rxFilter === "OTC" && sch !== "OTC") return false;
        if (rxFilter === "RX" && sch === "OTC") return false;
        if (!needle) return true;
        return `${p.name} ${p.genericName || ""} ${p.category || ""} ${p.manufacturer || ""}`
          .toLowerCase()
          .includes(needle);
      })
      .sort((a, b) => {
        if (sortBy === "low") return a.price - b.price;
        if (sortBy === "high") return b.price - a.price;
        return a.name.localeCompare(b.name);
      });
  }, [products, appliedQuery, category, rxFilter, sortBy]);

  const cartItems = useMemo(() => products.filter((p) => cart[p._id] > 0), [products, cart]);
  const cartCount = useMemo(() => Object.values(cart).reduce((s, n) => s + n, 0), [cart]);
  const subtotal = useMemo(
    () => cartItems.reduce((s, p) => s + Number(p.price) * cart[p._id], 0),
    [cartItems, cart]
  );

  const freeAbove = Number(settings?.freeDeliveryAbove ?? 499);
  const baseFee = Number(settings?.deliveryFee ?? 30);
  const deliveryFee =
    cartItems.length === 0 ? 0 : freeAbove > 0 && subtotal >= freeAbove ? 0 : baseFee;
  const total = subtotal + deliveryFee;
  const remainingForFree = Math.max(0, freeAbove - subtotal);
  const needsRx = cartItems.some((p) => (p.schedule || (p.rx ? "H" : "OTC")) !== "OTC");
  const needsH1 = cartItems.some((p) => p.schedule === "H1");
  const accepting = settings?.acceptingOrders !== false;

  const setQty = (id, n, maxStock = 10) =>
    setCart((prev) => {
      const clamped = Math.max(0, Math.min(10, maxStock, n));
      if (clamped === 0) {
        const next = { ...prev };
        delete next[id];
        return next;
      }
      return { ...prev, [id]: clamped };
    });

  async function placeOrder(e) {
    e.preventDefault();
    if (!customerEmail) {
      setMsg({ type: "error", text: "Please sign in first to place an order." });
      return;
    }
    const form = e.currentTarget;
    const data = new FormData(form);
    data.set("items", JSON.stringify(cartItems.map((p) => ({ id: p._id, qty: cart[p._id] }))));
    data.set("consent", data.get("consent") ? "true" : "false");

    setBusy(true);
    setMsg({ type: "", text: "" });
    try {
      const r = await fetch("/api/orders", { method: "POST", body: data });
      const j = await r.json();
      if (r.ok) {
        setCart({});
        form.reset();
        setMsg({
          type: "success",
          text: `Order confirmed! Invoice: ${j.invoiceNo || j.id}. Total: ${formatINR(j.total)}. ${
            needsRx
              ? "Our Registered Pharmacist will verify your prescription before dispatch."
              : "Your order is being processed."
          }`,
        });
      } else {
        setMsg({ type: "error", text: j.error || "Could not place order. Please try again." });
      }
    } catch {
      setMsg({ type: "error", text: "Network error. Please try again." });
    }
    setBusy(false);
  }

  async function submitRxInquiry(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    data.set("consent", data.get("consent") ? "true" : "false");
    setRxBusy(true);
    setRxMsg({ type: "", text: "" });
    try {
      const r = await fetch("/api/rx-inquiry", { method: "POST", body: data });
      const j = await r.json();
      if (r.ok) {
        form.reset();
        setRxMsg({
          type: "success",
          text: `Prescription received! Reference ID: ${j.ticketNo}. Our pharmacist will contact you shortly.`,
        });
      } else {
        setRxMsg({ type: "error", text: j.error || "Could not upload prescription." });
      }
    } catch {
      setRxMsg({ type: "error", text: "Network error. Please try again." });
    }
    setRxBusy(false);
  }

  return (
    <div className="flex min-h-screen flex-col bg-white">
      {/* Fused Signature Notch Header + Deep Emerald Catalog Hero */}
      <NotchHeroContainer settings={settings}>
        <SiteHeader
          settings={settings}
          cartCount={cartCount}
          onOpenCart={() => setCartOpen(true)}
          searchQuery={q}
          onSearchChange={setQ}
          onSearchSubmit={handleSearchNow}
          embedded
        />
        <section className="px-5 pb-7 pt-5 sm:px-8 sm:pb-9 lg:px-12">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-[11px] font-semibold text-emerald-100">
                <Pill className="h-3.5 w-3.5 text-emerald-300" /> Verified Pharmacy Catalog · DPCO MRP Compliant
              </div>
              <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                {category === "All" ? "Medicines & Healthcare" : category}
              </h1>
              <p className="text-sm text-emerald-50/85">
                {filtered.length} product{filtered.length !== 1 ? "s" : ""} · All prices inclusive of GST with batch &amp; expiry verification.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setRxMsg({ type: "", text: "" });
                setRxModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-forest shadow-md transition hover:bg-mint-soft"
            >
              <FileUp className="h-4 w-4" /> Upload Prescription
            </button>
          </div>
        </section>
      </NotchHeroContainer>

      <main className="flex-1">

        {/* Search + Filter + Product Grid on soft contour background */}
        <div className="bg-contour-white">
          <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSearchNow(q);
            }}
            className="flex flex-1 items-center gap-2 md:max-w-xl"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search medicine name, salt composition, brand..."
                aria-label="Search medicines"
                className="w-full rounded-full border border-gray-200 bg-white py-2.5 pl-9 pr-9 text-sm text-gray-900 focus:border-forest"
              />
              {q && (
                <button
                  type="button"
                  onClick={() => handleSearchNow("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-forest px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-forest-light"
            >
              <Search className="h-3.5 w-3.5" /> Search
            </button>
          </form>
          <div className="flex items-center gap-2">
            <select
              value={rxFilter}
              onChange={(e) => setRxFilter(e.target.value)}
              aria-label="Filter by prescription requirement"
              className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-medium text-gray-800"
            >
              <option value="All">All Types (OTC + Rx)</option>
              <option value="OTC">OTC Only</option>
              <option value="RX">Prescription (Rx)</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort products"
              className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-medium text-gray-800"
            >
              <option value="name">Sort: A–Z</option>
              <option value="low">Price: Low to High</option>
              <option value="high">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Category Pills */}
        <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-2">
          {availableCategories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                category === c
                  ? "border-forest bg-forest text-white shadow-xs"
                  : "border-emerald-100 bg-mint-bubble text-forest hover:border-forest/40 hover:bg-mint-soft"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {!accepting && (
          <div className="mt-4 flex items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Online ordering is temporarily paused. Please call the store for urgent needs.</span>
          </div>
        )}

        {dbError && (
          <div className="mt-4 flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{dbError}</span>
          </div>
        )}

        {/* Product Grid */}
        {filtered.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed border-gray-300 bg-white p-12 text-center">
            <Pill className="mx-auto h-9 w-9 text-gray-400" />
            <h2 className="mt-3 text-base font-bold text-gray-900">No matching products found</h2>
            <p className="mt-1 text-xs text-gray-500">Try adjusting your search query or filters.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  handleSearchNow("");
                  setCategory("All");
                  setRxFilter("All");
                }}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-800 hover:bg-gray-50"
              >
                Clear Filters
              </button>
              <button
                type="button"
                onClick={() => setRxModalOpen(true)}
                className="rounded-lg bg-forest px-4 py-2 text-xs font-semibold text-white hover:bg-forest-light"
              >
                Upload Prescription
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-3.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {filtered.map((p) => (
              <ProductCard
                key={p._id}
                product={p}
                qty={cart[p._id] || 0}
                accepting={accepting}
                onSelect={setSelected}
                onSetQty={setQty}
              />
            ))}
          </div>
        )}

            <div className="mt-10 flex items-start gap-2.5 rounded-xl border border-gray-200 bg-white p-4 text-[11px] leading-relaxed text-gray-600 shadow-xs">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
              <div>
                <strong className="text-gray-900">Statutory Notice:</strong>{" "}
                Medicine details are provided for reference only and do not replace advice from a
                Registered Medical Practitioner. Schedule H &amp; H1 drugs require a valid prescription
                verified by our Registered Pharmacist. Report adverse reactions to PvPI Helpline{" "}
                <strong className="text-gray-900">{settings?.pvpiHelpline || "1800-180-3024"}</strong>.
              </div>
            </div>
          </div>
        </div>
      </main>

      <SiteFooter settings={settings} />

      {cartCount > 0 && !cartOpen && (
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="fixed bottom-4 left-4 right-4 z-30 flex items-center justify-between rounded-xl bg-forest px-5 py-3 text-sm font-semibold text-white shadow-lg md:left-auto md:w-72 noprint"
        >
          <span className="inline-flex items-center gap-2">
            <ShoppingBag className="h-4 w-4" />
            {cartCount} item{cartCount > 1 ? "s" : ""}
          </span>
          <span className="tabular-nums">{formatINR(total)} →</span>
        </button>
      )}

      <ProductDetailModal
        product={selected}
        accepting={accepting}
        onClose={() => setSelected(null)}
        onAdd={(prod) => {
          setQty(prod._id, (cart[prod._id] || 0) + 1, prod.stock);
          setSelected(null);
          setCartOpen(true);
        }}
      />

      <CartDrawer
        open={cartOpen}
        cart={cart}
        cartItems={cartItems}
        cartCount={cartCount}
        subtotal={subtotal}
        deliveryFee={deliveryFee}
        total={total}
        freeAbove={freeAbove}
        remainingForFree={remainingForFree}
        needsRx={needsRx}
        needsH1={needsH1}
        accepting={accepting}
        customerEmail={customerEmail}
        busy={busy}
        msg={msg}
        onClose={() => setCartOpen(false)}
        onSetQty={setQty}
        onSubmitOrder={placeOrder}
      />

      <RxUploadModal
        open={rxModalOpen}
        customerEmail={customerEmail}
        busy={rxBusy}
        msg={rxMsg}
        onClose={() => setRxModalOpen(false)}
        onSubmit={submitRxInquiry}
      />
    </div>
  );
}
