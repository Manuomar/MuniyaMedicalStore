import Link from "next/link";
import {
  ShieldCheck,
  UserCheck,
  FileBadge2,
  AlertCircle,
  Clock,
  CheckCircle2,
  AlertTriangle,
  MapPin,
  Phone,
} from "lucide-react";
import { getPublicStoreData } from "../../lib/db";
import { daysSince, formatDateIN } from "../../lib/validate";
import { PVPI_HELPLINE } from "../../lib/constants";
import SiteHeader from "../components/SiteHeader";
import SiteFooter from "../components/SiteFooter";
import StockTable from "./StockTable";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Public Compliance, License & Stock Disclosure — Muniya Medical Store",
  description:
    "Login-free public disclosure of Drug Licences, Registered Pharmacist credentials & duty hours, and weekly-updated medicine stock list.",
};

export default async function CompliancePage() {
  const { products, settings } = await getPublicStoreData();
  const updatedDays = daysSince(settings.stockLastUpdatedAt);
  const stockCompliant = updatedDays !== null && updatedDays <= 7;
  const pharmacists = Array.isArray(settings.pharmacists) ? settings.pharmacists : [];
  const pvpi = settings.pvpiHelpline || PVPI_HELPLINE;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader settings={settings} />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 py-10 sm:px-6 lg:px-8">
        {/* Header Banner */}
        <section className="rounded-2xl border border-forest/20 bg-forest p-6 text-white sm:p-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-md bg-white/15 px-2.5 py-1 text-xs font-semibold text-white">
                <ShieldCheck className="h-3.5 w-3.5" /> Public · Login-Free · Inspection Ready
              </div>
              <h1 className="text-2xl font-bold sm:text-3xl">
                Pharmacy License &amp; Stock Disclosure
              </h1>
              <p className="max-w-2xl text-sm text-emerald-50/90">
                Public transparency portal complying with the Drugs &amp; Cosmetics Act 1940,
                Rule 65, UP FSDA Circular <strong className="text-white">FSDA/OC/2026-27/3208</strong>,
                and CDSCO Pharmacovigilance (PvPI) display guidelines. No login or OTP required.
              </p>
            </div>
            <div className="shrink-0 rounded-xl border border-white/20 bg-forest-dark/70 p-4 text-xs">
              <div className="font-semibold text-emerald-100">Stock Last Updated</div>
              <div className="mt-0.5 text-base font-bold">
                {settings.stockLastUpdatedAt
                  ? formatDateIN(settings.stockLastUpdatedAt, true)
                  : "Not Yet Marked"}
              </div>
              <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 font-medium">
                {stockCompliant ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                    <span>Updated {updatedDays === 0 ? "today" : `${updatedDays}d ago`} (≤7 days OK)</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-300" />
                    <span>
                      {updatedDays === null ? "Pending initial update" : `Updated ${updatedDays}d ago — refresh due`}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Licences & Premises Grid */}
        <section className="grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-sand bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 font-serif text-2xl font-bold text-forest">
              <FileBadge2 className="h-5 w-5 text-gold" /> Drug Licences &amp; Statutory IDs
            </h2>
            <dl className="mt-4 divide-y divide-sand/70 text-sm">
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-muted">Firm / Store Name</dt>
                <dd className="text-right font-semibold text-forest">{settings.storeName}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-muted">Legal Entity</dt>
                <dd className="text-right font-medium">{settings.legalName || "—"}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-muted">Form 20 (Retail General)</dt>
                <dd className="text-right">
                  <div className="font-semibold text-forest">{settings.drugLicense20 || "—"}</div>
                  {settings.drugLicense20Valid && (
                    <div className="text-xs text-muted">Valid till: {settings.drugLicense20Valid}</div>
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-muted">Form 21 (Retail Sch. C/C1)</dt>
                <dd className="text-right">
                  <div className="font-semibold text-forest">{settings.drugLicense21 || "—"}</div>
                  {settings.drugLicense21Valid && (
                    <div className="text-xs text-muted">Valid till: {settings.drugLicense21Valid}</div>
                  )}
                </dd>
              </div>
              {settings.drugLicenseWholesale && (
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-muted">Form 20B / 21B (Wholesale)</dt>
                  <dd className="text-right">
                    <div className="font-semibold text-forest">{settings.drugLicenseWholesale}</div>
                    {settings.drugLicenseWholesaleValid && (
                      <div className="text-xs text-muted">Valid till: {settings.drugLicenseWholesaleValid}</div>
                    )}
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-muted">GSTIN</dt>
                <dd className="text-right font-mono text-xs font-semibold">{settings.gstin || "—"}</dd>
              </div>
              {settings.fssaiNo && (
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-muted">FSSAI (Supplements/Food)</dt>
                  <dd className="text-right">
                    <div className="font-semibold">{settings.fssaiNo}</div>
                    {settings.fssaiValid && <div className="text-xs text-muted">Valid till: {settings.fssaiValid}</div>}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <div className="rounded-2xl border border-sand bg-white p-6 shadow-xs space-y-4">
            <h2 className="flex items-center gap-2 font-serif text-2xl font-bold text-forest">
              <MapPin className="h-5 w-5 text-gold" /> Licence Holder &amp; Premises
            </h2>
            <dl className="divide-y divide-sand/70 text-sm">
              <div className="py-2.5">
                <dt className="text-xs uppercase tracking-wide text-muted">Licence Holder / Proprietor</dt>
                <dd className="mt-0.5 font-semibold text-forest">{settings.licenceHolderName || "—"}</dd>
                {settings.licenceHolderAddress && (
                  <dd className="text-xs text-muted">{settings.licenceHolderAddress}</dd>
                )}
              </div>
              <div className="py-2.5">
                <dt className="text-xs uppercase tracking-wide text-muted">Licensed Premises Address</dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {settings.address}, {settings.cityStatePin}
                </dd>
              </div>
              <div className="flex flex-wrap justify-between gap-3 py-2.5">
                <div>
                  <dt className="text-xs uppercase tracking-wide text-muted">Store Timings</dt>
                  <dd className="mt-0.5 font-medium inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-gold" /> {settings.timings}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-muted">Contact</dt>
                  <dd className="mt-0.5 font-medium inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5 text-gold" /> {settings.phone}
                  </dd>
                </div>
              </div>
            </dl>

            {/* PvPI Helpline Box */}
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertCircle className="h-4 w-4 text-amber-700" />
                Adverse Drug Reaction (ADR) Reporting — PvPI (CDSCO)
              </div>
              <p className="mt-1 leading-relaxed">
                Report any medicine side effect or adverse drug reaction directly to the National
                Toll-Free Helpline <strong className="text-sm">{pvpi}</strong>.
              </p>
            </div>
          </div>
        </section>

        {/* Registered Pharmacist Roster */}
        <section className="space-y-4">
          <h2 className="flex items-center gap-2 font-serif text-3xl font-bold text-forest">
            <UserCheck className="h-6 w-6 text-gold" /> Registered Pharmacist Roster
          </h2>
          {pharmacists.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-sand bg-white p-6 text-sm text-muted">
              Add Registered Pharmacist details and photo from Admin Settings.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pharmacists.map((ph, idx) => (
                <div
                  key={`${ph.regNo}-${idx}`}
                  className="flex items-start gap-4 rounded-2xl border border-sand bg-white p-5 shadow-xs"
                >
                  {ph.photoUrl ? (
                    <img
                      src={ph.photoUrl}
                      alt={ph.name}
                      className="h-20 w-20 shrink-0 rounded-2xl border border-gold/40 object-cover"
                    />
                  ) : (
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-gold/40 bg-gold-soft font-serif text-2xl font-bold text-forest">
                      {(ph.name || "P").slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 space-y-1 text-xs">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        ph.status === "On Duty"
                          ? "bg-emerald-50 text-emerald-800"
                          : "bg-stone-100 text-stone-700"
                      }`}
                    >
                      {ph.status || "On Duty"}
                    </span>
                    <div className="text-base font-bold text-forest">{ph.name}</div>
                    <div className="text-muted">{ph.qualification || "Registered Pharmacist"}</div>
                    <div className="font-mono font-semibold text-ink">
                      Reg No: {ph.regNo || "—"}
                    </div>
                    <div className="inline-flex items-center gap-1 text-muted">
                      <Clock className="h-3 w-3 text-gold" /> {ph.dutyHours || settings.timings}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Weekly Updated Medicine Stock Table */}
        <section className="space-y-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-serif text-3xl font-bold text-forest">
                Public Medicine Stock List
              </h2>
              <p className="text-sm text-muted">
                Updated at least once every 7 days.
                {settings.isHospitalPharmacy
                  ? " Hospital Pharmacy Mode active: showing PTR (Price to Retailer) & PTC (Price to Consumer)."
                  : " Showing brand, generic/salt, manufacturer, schedule, MRP & live stock status."}
              </p>
            </div>
            <Link href="/medicines" className="text-sm font-semibold text-forest underline underline-offset-4">
              Go to Medicines Catalog →
            </Link>
          </div>

          <StockTable
            products={products}
            hospitalMode={Boolean(settings.isHospitalPharmacy)}
          />
        </section>
      </main>

      <SiteFooter settings={settings} />
    </div>
  );
}
