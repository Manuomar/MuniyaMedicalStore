import Link from "next/link";
import {
  Search,
  Home,
  Pill,
  ShieldCheck,
  Info,
  Phone,
  User,
  MapPin,
  ArrowRight,
  FileQuestion,
} from "lucide-react";
import { DEFAULT_SETTINGS } from "../lib/constants";

export const metadata = {
  title: "Page Not Found (404) — Muniya Medical Store",
  description: "The page you are looking for could not be found. Search medicines or return to Muniya Medical Store.",
};

const QUICK_LINKS = [
  { href: "/medicines", label: "Medicines Catalog", desc: "Browse OTC & Rx items", Icon: Pill },
  { href: "/compliance", label: "Licences & Stock", desc: "Public UP FSDA portal", Icon: ShieldCheck },
  { href: "/about", label: "About Our Store", desc: "Story, photos & details", Icon: Info },
  { href: "/account", label: "My Account & Orders", desc: "Track orders & profile", Icon: User },
];

export default function NotFound() {
  return (
    <div className="bg-hero-aura flex min-h-screen flex-col">
      {/* Minimal Brand Bar */}
      <header className="border-b border-gray-200 bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/logo.jpg"
              alt={DEFAULT_SETTINGS.storeName}
              className="h-9 w-9 rounded-lg border border-gray-200 object-cover"
            />
            <span className="text-sm font-bold text-gray-900">{DEFAULT_SETTINGS.storeName}</span>
          </Link>
          <a
            href={`tel:${DEFAULT_SETTINGS.phone.replace(/\s+/g, "")}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800 hover:border-forest hover:text-forest"
          >
            <Phone className="h-3.5 w-3.5 text-forest" /> {DEFAULT_SETTINGS.phone}
          </a>
        </div>
      </header>

      {/* Main 404 Content */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-4 py-14 text-center sm:px-6">
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-200 bg-gold-soft text-forest shadow-sm">
          <FileQuestion className="h-8 w-8" />
        </div>

        <p className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-forest">
          Error 404 · Prescription Not Found
        </p>

        <h1 className="mt-2 text-5xl font-extrabold tracking-tight text-gray-900 sm:text-6xl">
          Oops, wrong aisle.
        </h1>

        <p className="mt-3 max-w-lg text-sm leading-relaxed text-gray-600 sm:text-base">
          The page or medicine link you opened may have been moved, renamed, or is no longer available.
          Search our catalog below or jump straight back to a section you need.
        </p>

        {/* Quick Medicine Search Bar */}
        <form
          action="/medicines"
          method="GET"
          className="mt-7 flex w-full max-w-lg items-center gap-2 rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg shadow-teal-950/5"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              name="q"
              placeholder="Search medicines, salts, or health essentials..."
              className="w-full rounded-lg bg-transparent py-2.5 pl-9 pr-3 text-sm text-gray-900 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="shrink-0 rounded-lg bg-forest px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-forest-light sm:text-sm"
          >
            Search
          </button>
        </form>

        {/* Primary Buttons */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg bg-forest px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-forest-light"
          >
            <Home className="h-4 w-4" /> Back to Homepage
          </Link>
          <Link
            href="/contact"
            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-900 transition hover:border-forest hover:bg-gray-50"
          >
            <Phone className="h-4 w-4 text-forest" /> Contact Pharmacy
          </Link>
        </div>

        {/* Helpful Destinations */}
        <div className="mt-12 grid w-full gap-3 text-left sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_LINKS.map(({ href, label, desc, Icon }) => (
            <Link
              key={href}
              href={href}
              className="card-lift group rounded-xl border border-gray-200 bg-white p-4 hover:border-forest"
            >
              <div className="flex items-center justify-between">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gold-soft text-forest">
                  <Icon className="h-4 w-4" />
                </div>
                <ArrowRight className="h-4 w-4 text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-forest" />
              </div>
              <div className="mt-3 text-sm font-bold text-gray-900 group-hover:text-forest">{label}</div>
              <div className="mt-0.5 text-xs text-gray-500">{desc}</div>
            </Link>
          ))}
        </div>
      </main>

      {/* Compact Store Footer */}
      <footer className="border-t border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-5 gap-y-2 px-4 py-5 text-xs text-gray-500 sm:px-6">
          <span className="font-semibold text-gray-800">{DEFAULT_SETTINGS.storeName}</span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-forest" />
            {DEFAULT_SETTINGS.address}
          </span>
          <a
            href={`tel:${DEFAULT_SETTINGS.phone.replace(/\s+/g, "")}`}
            className="inline-flex items-center gap-1 font-medium text-forest hover:underline"
          >
            <Phone className="h-3.5 w-3.5" />
            {DEFAULT_SETTINGS.phone}
          </a>
        </div>
      </footer>
    </div>
  );
}
