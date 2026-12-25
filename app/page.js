import Link from "next/link";
import {
  ArrowRight,
  FileCheck2,
  ClipboardCheck,
  Truck,
  ShieldCheck,
  Phone,
  MapPin,
  Clock,
  UserCheck,
} from "lucide-react";
import { getPublicStoreData } from "../lib/db";
import SiteHeader from "./components/SiteHeader";
import SiteFooter from "./components/SiteFooter";
import HeroSection from "./components/shop/HeroSection";
import { NotchHeroContainer } from "./components/NotchDecor";
import CategoryIcon from "./components/CategoryIcon";
import ScheduleBadge from "./components/ScheduleBadge";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { products, settings, categories: dbCategories = [] } = await getPublicStoreData();
  const freeAbove = Number(settings?.freeDeliveryAbove ?? 499);
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

  // Rule 65(22): Highlight ONLY OTC items on the landing page (no Rx drug ads!)
  const featuredOtc = products
    .filter((p) => (p.schedule || (p.rx ? "H" : "OTC")) === "OTC")
    .slice(0, 5);

  const categories = [
    ...new Set([
      ...products.map((p) => p.category).filter(Boolean),
      ...dbCategories,
    ]),
  ].slice(0, 8);
  const pharmacists = Array.isArray(settings?.pharmacists) ? settings.pharmacists : [];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Pharmacy",
    name: settings?.storeName || "Muniya Medical Store",
    url: siteUrl,
    telephone: settings?.phone || "",
    email: settings?.email || "",
    currenciesAccepted: "INR",
    paymentAccepted: "Cash, UPI, Card, Cash on Delivery",
    address: {
      "@type": "PostalAddress",
      streetAddress: settings?.address || "",
      addressLocality: settings?.cityStatePin || "",
      addressRegion: "Uttar Pradesh",
      addressCountry: "IN",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: 25.831089,
      longitude: 80.1590848,
    },
    hasMap:
      process.env.STORE_MAP_URL ||
      "https://www.google.com/maps/place/Muniya+medical+store/@25.831089,80.1590848,17z/data=!3m1!4b1!4m6!3m5!1s0x399ce30031ecff7d:0x69c09877b7a90cad!8m2!3d25.831089!4d80.1590848!16s%2Fg%2F11_1fmvpxc",
    openingHours: settings?.timings || "",
    image: `${siteUrl}/store-front.jpg`,
  };

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* Fused Signature Notch Header + Deep Emerald Hero Card */}
      <NotchHeroContainer settings={settings} freeAbove={freeAbove}>
        <SiteHeader settings={settings} embedded />
        <HeroSection settings={settings} freeAbove={freeAbove} />
      </NotchHeroContainer>

      <main className="flex-1 bg-white">
        {/* 2. Signature Soft-Mint Circular Category Bubbles */}
        {categories.length > 0 && (
          <section className="bg-white border-b border-gray-100">
            <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-6 lg:px-8">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Shop by Category</h2>
                  <p className="mt-1 text-sm text-gray-500">
                    Tap a category to explore genuine medicines and wellness essentials.
                  </p>
                </div>
                <Link
                  href="/medicines"
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-mint-soft px-4 py-2 text-xs font-semibold text-forest transition hover:bg-forest hover:text-white"
                >
                  All Medicines <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="no-scrollbar mt-8 flex gap-5 overflow-x-auto pb-2 sm:grid sm:grid-cols-4 lg:grid-cols-8 lg:gap-4">
                {categories.map((cat) => (
                  <Link
                    key={cat}
                    href={`/medicines?category=${encodeURIComponent(cat)}`}
                    className="group flex min-w-[96px] flex-col items-center gap-2.5 text-center sm:min-w-0"
                  >
                    <div className="card-lift flex h-20 w-20 items-center justify-center rounded-full border border-emerald-100/80 bg-mint-bubble transition group-hover:border-forest/40 group-hover:bg-mint-soft sm:h-24 sm:w-24">
                      <CategoryIcon
                        category={cat}
                        className="h-8 w-8 text-forest transition group-hover:scale-110 sm:h-9 sm:w-9"
                        bgClassName="rounded-full bg-transparent text-forest"
                      />
                    </div>
                    <span className="line-clamp-2 text-xs font-semibold text-gray-800 transition group-hover:text-forest sm:text-[13px]">
                      {cat}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 3. Featured OTC Essentials (links to /medicines) */}
        {featuredOtc.length > 0 && (
          <section className="bg-contour-white">
            <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Everyday OTC Essentials</h2>
                  <p className="mt-1 text-sm text-gray-600">
                    Over-the-counter items available without a prescription. Prices include GST.
                  </p>
                </div>
                <Link
                  href="/medicines"
                  className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-forest hover:underline"
                >
                  View All <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
                {featuredOtc.map((p) => {
                  const mrp = Number(p.mrp ?? p.price);
                  const price = Number(p.price);
                  return (
                    <Link
                      key={p._id}
                      href={`/medicines?q=${encodeURIComponent(p.name)}`}
                      className="card-lift group flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white hover:border-forest"
                    >
                      <div className="aspect-[5/4] border-b border-gray-100 bg-gray-50 p-3">
                        {p.imageUrl ? (
                          <img src={p.imageUrl} alt={p.name} loading="lazy" decoding="async" className="h-full w-full object-contain" />
                        ) : (
                          <CategoryIcon category={p.category} className="h-8 w-8" />
                        )}
                      </div>
                      <div className="flex flex-1 flex-col p-3.5">
                        <ScheduleBadge schedule="OTC" />
                        <h3 className="mt-1.5 line-clamp-2 text-sm font-semibold text-gray-900 group-hover:text-forest">
                          {p.name}
                        </h3>
                        <p className="mt-0.5 truncate text-[11px] text-gray-500">{p.packSize}</p>
                        <div className="mt-auto flex items-baseline gap-2 pt-3">
                          <span className="text-base font-bold text-gray-900 tabular-nums">
                            ₹{price.toFixed(2)}
                          </span>
                          {mrp > price && (
                            <span className="text-xs text-gray-400 line-through tabular-nums">
                              ₹{mrp.toFixed(2)}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* 4. How Ordering Works */}
        <section className="bg-dot-grid border-t border-gray-200">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
            <h2 className="text-2xl font-bold text-gray-900">How It Works</h2>
            <p className="mt-1 text-sm text-gray-600">
              Simple, safe, and compliant medicine ordering in three steps.
            </p>
            <div className="relative mt-8 grid gap-6 md:grid-cols-3">
              {/* Subtle dashed flow line on desktop */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-[16%] right-[16%] top-11 hidden border-t-2 border-dashed border-forest/20 md:block"
              />
              {[
                {
                  step: "01",
                  Icon: FileCheck2,
                  title: "Choose or Upload Prescription",
                  desc: "Select OTC essentials from our catalog or securely upload your doctor's prescription (JPG, PNG, or PDF).",
                },
                {
                  step: "02",
                  Icon: ClipboardCheck,
                  title: "Pharmacist Verification",
                  desc: "Our registered pharmacist verifies every Schedule H/H1 prescription, batch number, and expiry date before packing.",
                },
                {
                  step: "03",
                  Icon: Truck,
                  title: "Cash Memo & Delivery",
                  desc: "Receive your sealed order with a GST Tax Invoice / Rule 65 Cash Memo right at your doorstep (COD).",
                },
              ].map(({ step, Icon, title, desc }) => (
                <div key={step} className="card-lift relative rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gold-soft text-forest">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-xs font-bold text-gray-400">{step}</span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-gray-900">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-gray-600">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Licensed Pharmacy & Pharmacist Summary */}
        <section className="bg-teal-grid text-white">
          <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8">
            <div className="space-y-4 lg:col-span-6">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-emerald-100">
                <ShieldCheck className="h-4 w-4" /> Verified &amp; Transparent
              </div>
              <h2 className="text-2xl font-bold text-white sm:text-3xl">
                Licensed under Drugs &amp; Cosmetics Act, 1940
              </h2>
              <p className="text-sm leading-relaxed text-emerald-50/90">
                Inspect our Form 20 &amp; 21 drug licences, registered pharmacist credentials and duty
                hours, and weekly-updated medicine stock list openly — no login required.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/compliance"
                  className="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-forest transition hover:bg-emerald-50"
                >
                  Open Compliance Portal
                </Link>
                <Link
                  href="/about"
                  className="rounded-lg border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
                >
                  About Our Store
                </Link>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-6">
              {pharmacists.length > 0 ? (
                pharmacists.slice(0, 2).map((ph, i) => (
                  <div key={i} className="rounded-xl border border-white/20 bg-white/10 p-4 backdrop-blur-sm">
                    <div className="flex items-center gap-3">
                      {ph.photoUrl ? (
                        <img src={ph.photoUrl} alt={ph.name} loading="lazy" decoding="async" className="h-12 w-12 rounded-lg border border-white/30 object-cover" />
                      ) : (
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white">
                          <UserCheck className="h-5 w-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-white">{ph.name}</div>
                        <div className="text-xs text-emerald-100">{ph.qualification}</div>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-white/15 pt-2.5 text-[11px] text-emerald-50">
                      <span className="font-mono font-semibold">{ph.regNo}</span>
                      <span>{ph.dutyHours}</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="overflow-hidden rounded-2xl border border-white/20 bg-white/10 p-2 backdrop-blur-sm sm:col-span-2">
                  <img
                    src="/store-shelves.jpg"
                    alt="Organized medicine shelves at Muniya Medical Store"
                    loading="lazy"
                    decoding="async"
                    className="aspect-[16/9] w-full rounded-xl object-cover"
                  />
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 6. Store Contact Strip */}
        <section className="border-t border-gray-200 bg-gray-50">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center lg:px-8">
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold text-gray-900">Need help with a prescription or order?</h2>
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-600">
                <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-forest" /> {settings?.address}</span>
                <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-forest" /> {settings?.timings}</span>
                <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5 text-forest" /> {settings?.phone}</span>
              </div>
            </div>
            <Link
              href="/contact"
              className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-900 hover:border-forest hover:bg-white"
            >
              Contact Us <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter settings={settings} />
    </div>
  );
}
