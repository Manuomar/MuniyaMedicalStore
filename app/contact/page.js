import Link from "next/link";
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  MessageSquare,
  ShieldAlert,
  ExternalLink,
  Navigation,
  UserCheck,
  ArrowUpRight,
} from "lucide-react";
import { getSafeSettings } from "../../lib/db";
import { PVPI_HELPLINE } from "../../lib/constants";
import SiteHeader from "../components/SiteHeader";
import SiteFooter from "../components/SiteFooter";
import { NotchHeroContainer } from "../components/NotchDecor";
import ContactForm from "./ContactForm";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Contact Us — Muniya Medical Store",
  description: "Store address, map location, phone number, opening hours, and contact form.",
};

const DEFAULT_PLACE_URL =
  "https://www.google.com/maps/place/Muniya+medical+store/@25.831089,80.1590848,17z/data=!3m1!4b1!4m6!3m5!1s0x399ce30031ecff7d:0x69c09877b7a90cad!8m2!3d25.831089!4d80.1590848!16s%2Fg%2F11_1fmvpxc?entry=ttu&g_ep=EgoyMDI2MTIxNi4wIKXMDSoASAFQAw%3D%3D";

function resolveMapUrls(settings) {
  const directEmbed = (process.env.STORE_MAP_EMBED_URL || "").trim();
  const envPlaceUrl = (process.env.STORE_MAP_URL || "").trim();
  const envLocation = (process.env.STORE_LOCATION || "").trim();
  const fallbackQuery = [settings.storeName, settings.address, settings.cityStatePin]
    .filter(Boolean)
    .join(", ");
  const query = envLocation || fallbackQuery;

  let embedUrl = "";
  if (directEmbed) {
    try {
      const u = new URL(directEmbed);
      if (
        u.protocol === "https:" &&
        (u.hostname === "www.google.com" || u.hostname === "maps.google.com")
      ) {
        embedUrl = u.toString();
      }
    } catch {
      embedUrl = "";
    }
  }
  if (!embedUrl && query) {
    embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(query)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
  }

  let externalUrl = DEFAULT_PLACE_URL;
  if (envPlaceUrl) {
    try {
      const u = new URL(envPlaceUrl);
      if (
        u.protocol === "https:" &&
        (u.hostname === "www.google.com" ||
          u.hostname === "maps.google.com" ||
          u.hostname === "maps.app.goo.gl")
      ) {
        externalUrl = u.toString();
      }
    } catch {
      externalUrl = DEFAULT_PLACE_URL;
    }
  }
  return { embedUrl, externalUrl };
}

const FAQS = [
  {
    q: "Do I need a doctor's prescription to order medicines?",
    a: "Over-the-counter (OTC) essentials like basic wellness, first aid, and daily care items can be ordered without a prescription. Schedule H and H1 medicines strictly require a valid Registered Medical Practitioner (RMP) prescription uploaded securely on the site before our pharmacist approves and dispatches your order.",
  },
  {
    q: "Do you sell Schedule X or controlled medicines online?",
    a: "No. In compliance with the Drugs & Cosmetics Act, 1940, Schedule X and controlled habit-forming preparations are strictly unavailable for online ordering and are dispensed only in-store against original prescriptions.",
  },
  {
    q: "What are your delivery charges and payment options?",
    a: "We offer Cash on Delivery (COD) for local orders. Orders above the free-delivery threshold qualify for free delivery; a small flat local delivery charge applies below it. You can also pay via Cash, UPI, or Card directly at our counter.",
  },
  {
    q: "Will I get a proper GST bill with batch and expiry details?",
    a: "Yes. Every order and counter purchase comes with a Rule 65 Cash Memo / GST Tax Invoice listing batch number, expiry date, HSN code, GST breakup, and MRP.",
  },
  {
    q: "Can I return or exchange medicines?",
    a: "For patient safety, prescription and opened medicines cannot be returned once sold. However, if you receive a damaged, wrong, tampered, or expired item, please contact us or submit a ticket on the Grievance Portal within 48 hours for a prompt resolution.",
  },
  {
    q: "How can I report a medicine side effect or complaint?",
    a: "For formal order or service complaints, use our Grievance Redressal Portal (acknowledged within 48 hours). To report an adverse drug reaction (ADR), call the CDSCO PvPI Toll-Free Helpline at 1800-180-3024.",
  },
];

export default async function ContactPage() {
  const settings = await getSafeSettings();
  const pvpi = settings.pvpiHelpline || PVPI_HELPLINE;
  const waNum = (settings.whatsapp || settings.phone || "").replace(/\D/g, "");
  const telHref = `tel:${(settings.phone || "").replace(/\s+/g, "")}`;
  const { embedUrl, externalUrl } = resolveMapUrls(settings);

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      {/* Fused Signature Notch Header + Deep Emerald Contact Hero */}
      <NotchHeroContainer settings={settings}>
        <SiteHeader settings={settings} embedded />
        <section className="px-5 pb-8 pt-6 sm:px-8 sm:pb-10 lg:px-12 lg:pb-12">
          <div className="space-y-7">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold text-emerald-100">
                <span className="h-2 w-2 rounded-full bg-emerald-300" aria-hidden="true" />
                {settings.cityStatePin?.split(",")[0] || "Bharuwa Sumerpur"} · Contact &amp; Location
              </div>
              <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-5xl">
                Get in touch with us
              </h1>
              <p className="text-sm leading-relaxed text-emerald-50/85 sm:text-base">
                Need to confirm medicine availability, check a prescription order, or get directions
                to our pharmacy? Reach our counter directly or send a message below.
              </p>
            </div>

            {/* 4 Signature High-Craft Quick Action Cards inside Emerald Frame */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {/* Call Counter */}
              <a
                href={telHref}
                className="group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-white/60 bg-gradient-to-br from-white via-white to-mint-soft p-5 text-gray-900 shadow-lg shadow-black/15 transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/25"
              >
                <Phone
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-4 -right-4 h-24 w-24 -rotate-12 text-forest/[0.06] transition duration-300 group-hover:scale-110 group-hover:text-forest/[0.11]"
                />
                <div className="relative flex items-start justify-between gap-2">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-forest to-forest-light text-white shadow-sm shadow-forest/25">
                    <Phone className="h-5 w-5" />
                  </div>
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-forest/5 text-forest transition duration-200 group-hover:bg-forest group-hover:text-white">
                    <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </div>
                <div className="relative mt-5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-forest/80">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
                    Call Counter
                  </div>
                  <div className="mt-1 truncate text-base font-extrabold tracking-tight text-gray-900 group-hover:text-forest tabular-nums">
                    {settings.phone}
                  </div>
                  <div className="mt-1 truncate text-[11px] text-gray-500">
                    {settings.timings || "Open daily"}
                  </div>
                </div>
              </a>

              {/* WhatsApp */}
              {waNum ? (
                <a
                  href={`https://wa.me/${waNum}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-white/60 bg-gradient-to-br from-white via-white to-emerald-50/90 p-5 text-gray-900 shadow-lg shadow-black/15 transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/25"
                >
                  <MessageSquare
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-4 -right-4 h-24 w-24 -rotate-12 text-emerald-600/[0.07] transition duration-300 group-hover:scale-110 group-hover:text-emerald-600/[0.12]"
                  />
                  <div className="relative flex items-start justify-between gap-2">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-sm shadow-emerald-600/25">
                      <MessageSquare className="h-5 w-5" />
                    </div>
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 transition duration-200 group-hover:bg-emerald-600 group-hover:text-white">
                      <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </span>
                  </div>
                  <div className="relative mt-5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                      WhatsApp
                    </div>
                    <div className="mt-1 text-base font-extrabold tracking-tight text-gray-900 group-hover:text-emerald-700">
                      Chat Directly
                    </div>
                    <div className="mt-1 truncate text-[11px] text-gray-500">
                      Quick stock &amp; Rx inquiry
                    </div>
                  </div>
                </a>
              ) : (
                <div className="relative flex h-full flex-col justify-between rounded-2xl bg-white/10 p-5 text-white/70 ring-1 ring-white/15">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10">
                    <MessageSquare className="h-5 w-5" />
                  </div>
                  <div className="mt-5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider">WhatsApp</div>
                    <div className="mt-1 text-base font-bold">Not configured</div>
                  </div>
                </div>
              )}

              {/* Directions */}
              <a
                href={externalUrl || "#map"}
                target={externalUrl ? "_blank" : undefined}
                rel={externalUrl ? "noopener noreferrer" : undefined}
                className="group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-white/60 bg-gradient-to-br from-white via-white to-sky-50/90 p-5 text-gray-900 shadow-lg shadow-black/15 transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/25"
              >
                <Navigation
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-4 -right-4 h-24 w-24 -rotate-12 text-sky-600/[0.07] transition duration-300 group-hover:scale-110 group-hover:text-sky-600/[0.12]"
                />
                <div className="relative flex items-start justify-between gap-2">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-sky-600 text-white shadow-sm shadow-sky-600/25">
                    <Navigation className="h-5 w-5" />
                  </div>
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-sky-50 text-sky-700 transition duration-200 group-hover:bg-sky-600 group-hover:text-white">
                    <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </div>
                <div className="relative mt-5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-700">
                    Directions
                  </div>
                  <div className="mt-1 truncate text-base font-extrabold tracking-tight text-gray-900 group-hover:text-sky-700">
                    Open Google Maps
                  </div>
                  <div className="mt-1 truncate text-[11px] text-gray-500">
                    {settings.address}
                  </div>
                </div>
              </a>

              {/* Email */}
              <a
                href={`mailto:${settings.email}`}
                className="group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-white/60 bg-gradient-to-br from-white via-white to-amber-50/90 p-5 text-gray-900 shadow-lg shadow-black/15 transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/25"
              >
                <Mail
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-4 -right-4 h-24 w-24 -rotate-12 text-amber-700/[0.07] transition duration-300 group-hover:scale-110 group-hover:text-amber-700/[0.12]"
                />
                <div className="relative flex items-start justify-between gap-2">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 text-white shadow-sm shadow-amber-600/25">
                    <Mail className="h-5 w-5" />
                  </div>
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-amber-50 text-amber-800 transition duration-200 group-hover:bg-amber-600 group-hover:text-white">
                    <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </div>
                <div className="relative mt-5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
                    Email Support
                  </div>
                  <div className="mt-1 truncate text-sm font-extrabold tracking-tight text-gray-900 group-hover:text-amber-800 sm:text-[15px]">
                    {settings.email}
                  </div>
                  <div className="mt-1 truncate text-[11px] text-gray-500">
                    Billing &amp; prescription queries
                  </div>
                </div>
              </a>
            </div>
          </div>
        </section>
      </NotchHeroContainer>

      <main className="flex-1">

        {/* Main Details + Form over subtle medical-cross pattern */}
        <section className="bg-medical-cross">
          <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8">
            {/* Left Info Column */}
            <div className="space-y-5 lg:col-span-5">
              {/* Real Storefront Preview Card */}
              <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                <img
                  src="/store-front.jpg"
                  alt={`${settings.storeName} — ${settings.address}`}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[16/10] w-full object-cover object-top"
                />
                <div className="space-y-3.5 p-5 text-sm">
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gold-soft text-forest">
                      <MapPin className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="font-bold text-gray-900">Pharmacy Address</div>
                      <p className="mt-0.5 text-xs text-gray-600">{settings.address}</p>
                      <p className="text-xs text-gray-600">{settings.cityStatePin}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gold-soft text-forest">
                      <Clock className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="font-bold text-gray-900">Opening Hours</div>
                      <p className="mt-0.5 text-xs text-gray-600">{settings.timings}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gold-soft text-forest">
                      <UserCheck className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="font-bold text-gray-900">Proprietor</div>
                      <p className="mt-0.5 text-xs text-gray-600">{settings.licenceHolderName || "Neeraj Gupta"}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 rounded-xl border border-gray-200 bg-white/95 p-5 text-xs text-gray-700 shadow-xs">
                <div className="flex items-center gap-1.5 font-bold text-gray-900">
                  <ShieldAlert className="h-4 w-4 text-forest" /> Grievance &amp; ADR Helplines
                </div>
                <p>
                  <strong>Grievance Officer:</strong> {settings.grievanceName}
                  {settings.grievanceEmail ? ` (${settings.grievanceEmail})` : ""}
                  <br />
                  Formal complaint?{" "}
                  <Link href="/policies/grievance" className="font-semibold text-forest underline">
                    Open Grievance Portal →
                  </Link>
                </p>
                <p className="pt-1">
                  <strong>Report Medicine Side Effects (PvPI):</strong> Toll-Free{" "}
                  <strong className="text-gray-900">{pvpi}</strong>
                </p>
              </div>
            </div>

            {/* Right Form */}
            <div className="lg:col-span-7">
              <div className="rounded-2xl shadow-lg shadow-teal-950/5">
                <ContactForm />
              </div>
            </div>
          </div>
        </section>

        {/* Full-Width Teal Grid Map Showcase */}
        {embedUrl && (
          <section id="map" className="bg-teal-grid py-14 text-white">
            <div className="mx-auto w-full max-w-6xl space-y-5 px-4 sm:px-6 lg:px-8">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-100">
                    Visit Our Store
                  </p>
                  <h2 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
                    Find Us on the Map
                  </h2>
                  <p className="mt-0.5 text-xs text-emerald-50/90">
                    {settings.address}, {settings.cityStatePin}
                  </p>
                </div>
                {externalUrl && (
                  <a
                    href={externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-forest transition hover:bg-emerald-50"
                  >
                    Open Directions in Google Maps <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              <div className="overflow-hidden rounded-2xl border border-white/25 bg-white p-2 shadow-2xl shadow-black/20">
                <iframe
                  title={`${settings.storeName} Location Map`}
                  src={embedUrl}
                  className="h-[380px] w-full rounded-xl border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
              </div>
            </div>
          </section>
        )}

        {/* Frequently Asked Questions (FAQ) */}
        <section id="faq" className="bg-contour-white border-t border-gray-200 py-14">
          <div className="mx-auto w-full max-w-4xl space-y-8 px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-forest">
                Helpful Answers
              </p>
              <h2 className="mt-1 text-2xl font-bold text-gray-900 sm:text-3xl">
                Frequently Asked Questions
              </h2>
              <p className="mt-1.5 text-sm text-gray-600">
                Quick answers about prescriptions, delivery, billing, and returns.
              </p>
            </div>

            <div className="space-y-3">
              {FAQS.map((item) => (
                <details
                  key={item.q}
                  className="group rounded-xl border border-gray-200 bg-white px-5 py-4 shadow-xs transition open:border-forest/40"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-gray-900 marker:hidden">
                    <span>{item.q}</span>
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold-soft text-forest transition group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="mt-3 border-t border-gray-100 pt-3 text-sm leading-relaxed text-gray-600">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter settings={settings} />
    </div>
  );
}
