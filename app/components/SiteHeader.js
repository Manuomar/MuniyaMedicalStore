"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, X, User, ShoppingBag, Search, ShieldCheck, Globe, MapPin } from "lucide-react";
import { useLang } from "./LanguageProvider";
import { useCustomer } from "./CustomerProvider";
import { ConcaveCorner, MintAnnouncementBar } from "./NotchDecor";

export default function SiteHeader({
  settings,
  cartCount,
  onOpenCart,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  embedded = false,
}) {
  const [open, setOpen] = useState(false);
  const [localQ, setLocalQ] = useState(searchQuery || "");
  const pathname = usePathname();
  const router = useRouter();
  const { lang, setLang, t } = useLang();
  const { user: customer } = useCustomer();

  const storeName = settings?.storeName || "Muniya Medical Store";
  const shortName = storeName.replace(/\s*Store$/i, "");
  const city = (settings?.cityStatePin || "Bharuwa Sumerpur").split(",")[0].trim();

  const navLinks = [
    { href: "/", label: t("navHome") },
    { href: "/medicines", label: t("navMedicines") },
    { href: "/about", label: t("navAbout") },
    { href: "/contact", label: t("navContact") },
    { href: "/compliance", label: t("navCompliance") },
  ];

  const isActive = (href) =>
    href === "/" ? pathname === "/" : pathname?.startsWith(href);

  const searchValue = typeof onSearchChange === "function" ? searchQuery : localQ;

  function handleSearchInput(val) {
    if (typeof onSearchChange === "function") {
      onSearchChange(val);
    } else {
      setLocalQ(val);
    }
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    const term = (searchValue || "").trim();
    if (typeof onSearchSubmit === "function") {
      setOpen(false);
      onSearchSubmit(searchValue || "");
      return;
    }
    if (typeof onSearchChange === "function") {
      setOpen(false);
      return;
    }
    setOpen(false);
    router.push(term ? `/medicines?q=${encodeURIComponent(term)}` : "/medicines");
  }

  const barInner = (
    <div className="relative flex min-h-[68px] items-center justify-between gap-2 sm:min-h-[76px] sm:gap-3">
      {/* Signature White Notched Brand Cutout */}
      <div
        className={`relative z-20 flex shrink-0 items-center self-stretch bg-white pl-3 pr-4 sm:pl-5 sm:pr-6 ${
          embedded
            ? "rounded-br-[20px] rounded-tl-[24px] sm:rounded-br-[28px] sm:rounded-tl-[30px]"
            : "rounded-br-[20px] rounded-tl-[22px] rounded-bl-[22px] border-r border-white/10"
        }`}
      >
        <Link href="/" className="flex items-center gap-2.5 py-2.5">
          <img
            src="/logo.jpg"
            alt={storeName}
            className="h-9 w-9 shrink-0 rounded-xl border border-gray-200 object-cover sm:h-10 sm:w-10"
          />
          <div className="leading-none">
            <div className="text-sm font-extrabold tracking-tight text-forest sm:text-[17px]">
              {shortName}
            </div>
            <div className="mt-0.5 hidden text-[10px] font-medium text-gray-500 sm:block">
              {t("licensedSubtitle")}
            </div>
          </div>
        </Link>

        {/* Concave fillet to the RIGHT of the white notch */}
        <ConcaveCorner
          size={28}
          className="absolute left-full top-0 hidden h-7 w-7 sm:block"
        />
        <ConcaveCorner
          size={20}
          className="absolute left-full top-0 h-5 w-5 sm:hidden"
        />

        {/* Concave fillet BELOW the white notch (only when fused into a taller hero card) */}
        {embedded && (
          <>
            <ConcaveCorner
              size={28}
              className="absolute left-0 top-full hidden h-7 w-7 sm:block"
            />
            <ConcaveCorner
              size={20}
              className="absolute left-0 top-full h-5 w-5 sm:hidden"
            />
          </>
        )}
      </div>

      {/* Right Navigation, Search & Controls inside Deep Emerald Bar */}
      <div className="flex min-w-0 flex-1 items-center justify-end gap-2 py-2.5 pl-4 pr-3.5 sm:gap-2.5 sm:pl-6 sm:pr-5 lg:justify-between lg:pl-8 lg:pr-6">
        {/* Desktop Pill Nav */}
        <nav className="hidden min-w-0 items-center gap-0.5 lg:flex" aria-label="Primary">
          {navLinks.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium transition xl:px-3.5 ${
                isActive(l.href)
                  ? "bg-white font-semibold text-forest shadow-xs"
                  : "text-white/85 hover:bg-white/10 hover:text-white"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        {/* Right Cluster: Pill Search + Location + Lang + Account + Cart */}
        <div className="flex shrink-0 items-center gap-2">
          <form
            onSubmit={handleSearchSubmit}
            className="relative hidden w-48 xl:block 2xl:w-64"
          >
            <input
              type="search"
              value={searchValue}
              onChange={(e) => handleSearchInput(e.target.value)}
              placeholder="Search medicines..."
              aria-label="Search medicines"
              className="w-full rounded-full border border-white/25 bg-white/5 py-1.5 pl-4 pr-9 text-xs text-white placeholder:text-white/60 transition focus:border-white/70 focus:bg-white/10 focus:outline-none focus:ring-0"
              style={{ boxShadow: "none" }}
            />
            <button
              type="submit"
              aria-label="Search"
              title="Search"
              className="absolute right-1 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white hover:text-forest"
            >
              <Search className="h-3 w-3" />
            </button>
          </form>

          {/* Compact Location Chip (wide screens only so nav never overflows) */}
          <Link
            href="/contact#map"
            className="hidden items-center gap-1.5 rounded-full px-2 py-1 text-left text-white/90 transition hover:bg-white/10 min-[1520px]:flex"
            title={settings?.address}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/25">
              <MapPin className="h-3.5 w-3.5" />
            </span>
            <span className="leading-tight">
              <span className="block text-[10px] text-white/65">Store at</span>
              <span className="block max-w-[125px] truncate text-xs font-semibold text-white">
                {city}
              </span>
            </span>
          </Link>

          {/* Language Toggle */}
          <button
            type="button"
            onClick={() => setLang(lang === "en" ? "hi" : "en")}
            title={lang === "en" ? "Switch to Hindi" : "Switch to English"}
            aria-label="Toggle language"
            className="inline-flex h-9 items-center gap-1 rounded-full border border-white/25 bg-white/5 px-2.5 text-xs font-semibold text-white transition hover:bg-white/15 sm:px-3"
          >
            <Globe className="h-3.5 w-3.5 text-emerald-200" />
            <span>{lang === "en" ? "हिं" : "EN"}</span>
          </button>

          {/* Account / Logged-In Customer Name Pill */}
          <Link
            href="/account"
            title={customer ? `Signed in as ${customer.name} (${customer.email})` : t("navAccount")}
            aria-label={customer ? `Account (${customer.name})` : t("navAccount")}
            className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border text-xs font-semibold text-white transition ${
              customer
                ? "border-emerald-300/60 bg-white/15 pl-1.5 pr-2 hover:bg-white/25 sm:pr-3.5"
                : "border-white/25 bg-white/5 px-2.5 hover:bg-white/15 sm:px-3.5"
            }`}
          >
            {customer ? (
              <>
                <span className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-extrabold text-forest">
                  {(customer.firstName || customer.name || "U").slice(0, 1).toUpperCase()}
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-forest bg-emerald-400"
                  />
                </span>
                <span className="hidden max-w-[96px] truncate sm:inline">
                  {customer.firstName || customer.name}
                </span>
              </>
            ) : (
              <>
                <User className="h-4 w-4 text-emerald-200" />
                <span className="hidden sm:inline">{t("navAccount")}</span>
              </>
            )}
          </Link>

          {/* Circular Cart / Order Icon Button */}
          {typeof onOpenCart === "function" ? (
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={t("navCart")}
              className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white text-forest shadow-xs transition hover:bg-mint-soft"
            >
              <ShoppingBag className="h-4 w-4" />
              {cartCount > 0 && (
                <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-extrabold text-forest-dark tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>
          ) : (
            <Link
              href="/medicines"
              aria-label={t("navOrder")}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white text-forest shadow-xs transition hover:bg-mint-soft"
            >
              <ShoppingBag className="h-4 w-4" />
            </Link>
          )}

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white transition hover:bg-white/20 lg:hidden"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {open && (
        <nav
          className="absolute left-2 right-2 top-[calc(100%+8px)] z-50 rounded-2xl border border-gray-200 bg-white p-3.5 text-gray-900 shadow-2xl shadow-forest/20 lg:hidden"
          aria-label="Mobile"
        >
          <form onSubmit={handleSearchSubmit} className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={searchValue}
              onChange={(e) => handleSearchInput(e.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label="Search medicines"
              className="w-full rounded-full border border-gray-200 bg-gray-50 py-2 pl-9 pr-3 text-sm text-gray-900 focus:border-forest focus:bg-white"
            />
          </form>
          <div className="flex flex-col gap-1">
            {navLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className={`rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive(l.href)
                    ? "bg-mint-soft font-semibold text-forest"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                {l.label}
              </Link>
            ))}
            <Link
              href="/compliance"
              onClick={() => setOpen(false)}
              className="mt-1.5 inline-flex items-center gap-2 rounded-xl bg-forest px-3.5 py-2.5 text-xs font-semibold text-white"
            >
              <ShieldCheck className="h-4 w-4" /> {t("publicPortalLink")}
            </Link>
          </div>
        </nav>
      )}
    </div>
  );

  if (embedded) {
    return <header className="relative z-30 noprint">{barInner}</header>;
  }

  return (
    <header className="relative z-40 bg-white noprint">
      <MintAnnouncementBar settings={settings} />
      <div className="mx-auto w-full max-w-[1680px] px-2.5 pb-3 pt-2 sm:px-4 lg:px-5">
        <div className="rounded-[22px] bg-forest text-white shadow-sm">{barInner}</div>
      </div>
    </header>
  );
}
