import Link from "next/link";
import { ShieldCheck, Clock, MapPin, Phone, Mail, UserCheck, ArrowRight, FileCheck2 } from "lucide-react";
import { getSafeSettings } from "../../lib/db";
import SiteHeader from "../components/SiteHeader";
import SiteFooter from "../components/SiteFooter";
import { ConcaveCorner, NotchHeroContainer } from "../components/NotchDecor";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "About & Licenses — Muniya Medical Store",
  description: "About Muniya Medical Store, Bharuwa Sumerpur — real store gallery, drug licences, and proprietor details.",
};

export default async function AboutPage() {
  const settings = await getSafeSettings();
  const pharmacists = Array.isArray(settings.pharmacists) ? settings.pharmacists : [];

  return (
    <div className="flex min-h-screen flex-col bg-white">
      {/* Fused Signature Notch Header + Deep Emerald Story Hero */}
      <NotchHeroContainer settings={settings}>
        <SiteHeader settings={settings} embedded />
        <section className="px-5 pb-8 pt-6 sm:px-8 sm:pb-10 lg:px-12 lg:pb-12">
          <div className="grid items-center gap-8 md:grid-cols-12 lg:gap-12">
            <div className="space-y-5 md:col-span-7">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold text-emerald-100">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" /> About Our Pharmacy
              </div>
              <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-5xl">
                {settings.storeName}
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-emerald-50/85 sm:text-base">
                Serving <strong className="text-white">{settings.cityStatePin}</strong> from{" "}
                <strong className="text-white">{settings.address}</strong>, {settings.legalName} is a
                licensed community pharmacy committed to genuine medicines, everyday healthcare
                essentials, and transparent Rule 65 billing.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/medicines"
                  className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-forest shadow-sm transition hover:bg-mint-soft"
                >
                  Browse Medicines <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/compliance"
                  className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
                >
                  <FileCheck2 className="h-4 w-4" /> License &amp; Stock
                </Link>
              </div>
            </div>

            <div className="md:col-span-5">
              <div className="relative mx-auto w-full max-w-[420px] overflow-hidden rounded-[26px] bg-white/5 shadow-2xl shadow-black/25 ring-1 ring-white/15 md:ml-auto md:mr-0">
                <img
                  src="/store-counter.jpg"
                  alt={`${settings.storeName} counter — Prop. ${settings.licenceHolderName || "Neeraj Gupta"}`}
                  loading="eager"
                  decoding="async"
                  className="aspect-square w-full object-contain bg-forest-dark"
                />
                <div className="relative sm:absolute sm:bottom-0 sm:right-0">
                  <div className="relative rounded-tl-[24px] bg-white px-4 py-3 text-gray-900 shadow-lg">
                    <ConcaveCorner
                      size={22}
                      className="absolute bottom-full right-0 hidden h-[22px] w-[22px] rotate-180 sm:block"
                    />
                    <ConcaveCorner
                      size={22}
                      className="absolute bottom-0 right-full hidden h-[22px] w-[22px] rotate-180 sm:block"
                    />
                    <div className="text-xs font-extrabold text-forest">
                      Prop. {settings.licenceHolderName || "Neeraj Gupta"}
                    </div>
                    <div className="mt-0.5 text-[11px] text-gray-500">{settings.timings}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </NotchHeroContainer>

      <main className="flex-1">

        {/* Inside Our Pharmacy Gallery (subtle medical-cross pattern) */}
        <section className="bg-medical-cross border-b border-gray-200 py-14">
          <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-forest">
                  Real Store Photos
                </p>
                <h2 className="mt-1 text-2xl font-bold text-gray-900 sm:text-3xl">
                  Inside Our Pharmacy
                </h2>
              </div>
              <Link
                href="/contact#map"
                className="inline-flex items-center gap-1 text-sm font-semibold text-forest hover:underline"
              >
                Visit Store Map <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid gap-5 sm:grid-cols-3">
              {[
                { src: "/store-front.jpg", caption: "Storefront · Pailani Bus Stop" },
                { src: "/store-shelves.jpg", caption: "Organized Medicine Shelves" },
                { src: "/store-wellness.jpg", caption: "Wellness & OTC Counter" },
              ].map((img) => (
                <figure
                  key={img.src}
                  className="card-lift overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs"
                >
                  <img
                    src={img.src}
                    alt={img.caption}
                    loading="lazy"
                    decoding="async"
                    className="aspect-square w-full object-cover object-top"
                  />
                  <figcaption className="border-t border-gray-100 px-4 py-3 text-xs font-semibold text-gray-700">
                    {img.caption}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* Licences & Store Information */}
        <section className="bg-contour-white py-14">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 sm:px-6 md:grid-cols-2 lg:px-8">
            <div className="card-lift space-y-3 rounded-2xl border border-gray-200 bg-white p-6 text-sm shadow-xs">
              <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900">
                <ShieldCheck className="h-5 w-5 text-forest" /> Licences &amp; Statutory Details
              </h2>
              <dl className="divide-y divide-gray-100 text-xs sm:text-sm">
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-gray-500">Licence Holder / Proprietor</dt>
                  <dd className="text-right font-semibold text-gray-900">{settings.licenceHolderName || "Neeraj Gupta"}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-gray-500">Form 20 (Retail General)</dt>
                  <dd className="text-right font-semibold text-gray-900">{settings.drugLicense20 || "Displayed in store"}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-gray-500">Form 21 (Retail Sch. C/C1)</dt>
                  <dd className="text-right font-semibold text-gray-900">{settings.drugLicense21 || "Displayed in store"}</dd>
                </div>
                {settings.drugLicenseWholesale && (
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-gray-500">Wholesale</dt>
                    <dd className="text-right font-semibold text-gray-900">{settings.drugLicenseWholesale}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-gray-500">GSTIN</dt>
                  <dd className="text-right font-mono font-semibold text-gray-900">{settings.gstin || "Available on request"}</dd>
                </div>
                {settings.fssaiNo && (
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-gray-500">FSSAI</dt>
                    <dd className="text-right font-semibold text-gray-900">{settings.fssaiNo}</dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="card-lift flex flex-col justify-between space-y-4 rounded-2xl border border-gray-200 bg-white p-6 text-sm shadow-xs">
              <div className="space-y-4">
                <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900">
                  <MapPin className="h-5 w-5 text-forest" /> Store Information
                </h2>
                <ul className="space-y-3 text-gray-600">
                  <li className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
                    <span>{settings.address}, {settings.cityStatePin}</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Phone className="h-4 w-4 shrink-0 text-forest" />
                    <a href={`tel:${(settings.phone || "").replace(/\s+/g, "")}`} className="font-semibold text-gray-900 hover:underline">
                      {settings.phone}
                    </a>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Mail className="h-4 w-4 shrink-0 text-forest" />
                    <a href={`mailto:${settings.email}`} className="hover:underline">{settings.email}</a>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Clock className="h-4 w-4 shrink-0 text-forest" />
                    <span>{settings.timings}</span>
                  </li>
                </ul>
              </div>
              <div className="flex flex-wrap gap-3 border-t border-gray-100 pt-4">
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-4 py-2 text-xs font-semibold text-white hover:bg-forest-light"
                >
                  Contact Store <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/contact#faq"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-50"
                >
                  Read FAQs
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Teal Grid Pharmacist / Compliance Highlight */}
        <section className="bg-teal-grid py-14 text-white">
          <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6 lg:px-8">
            {pharmacists.length > 0 ? (
              <>
                <h2 className="flex items-center gap-2 text-2xl font-bold text-white">
                  <UserCheck className="h-6 w-6 text-emerald-100" /> Registered Pharmacist Team
                </h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {pharmacists.map((ph, idx) => (
                    <div key={idx} className="flex items-start gap-4 rounded-xl border border-white/20 bg-white/10 p-5 backdrop-blur-sm">
                      {ph.photoUrl ? (
                        <img
                          src={ph.photoUrl}
                          alt={ph.name}
                          loading="lazy"
                          decoding="async"
                          className="h-16 w-16 shrink-0 rounded-lg border border-white/30 object-cover"
                        />
                      ) : (
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-white/15 text-lg font-bold text-white">
                          {(ph.name || "P").slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="space-y-0.5 text-xs">
                        <div className="text-sm font-bold text-white">{ph.name}</div>
                        <div className="text-emerald-100">{ph.qualification}</div>
                        <div className="font-mono font-semibold text-white">{ph.regNo}</div>
                        <div className="text-emerald-50/80">Duty: {ph.dutyHours}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
                <div className="max-w-xl space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-100">
                    Public Transparency Portal
                  </p>
                  <h2 className="text-2xl font-bold text-white sm:text-3xl">
                    Inspect Licences &amp; Weekly Stock Openly
                  </h2>
                  <p className="text-sm text-emerald-50/90">
                    View our live medicine stock list, compliance disclosures, and pharmacist details
                    without creating an account.
                  </p>
                </div>
                <Link
                  href="/compliance"
                  className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-forest transition hover:bg-emerald-50"
                >
                  Open Compliance Portal <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            )}
          </div>
        </section>
      </main>

      <SiteFooter settings={settings} />
    </div>
  );
}
