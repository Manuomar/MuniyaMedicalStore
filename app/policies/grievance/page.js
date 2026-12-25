import { ShieldAlert, Clock, Mail, Phone, MapPin, UserCheck } from "lucide-react";
import { getSafeSettings } from "../../../lib/db";
import { PVPI_HELPLINE } from "../../../lib/constants";
import SiteHeader from "../../components/SiteHeader";
import SiteFooter from "../../components/SiteFooter";
import GrievanceForm from "./GrievanceForm";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Grievance Redressal Officer — Muniya Medical Store",
};

export default async function GrievancePage() {
  const settings = await getSafeSettings();
  const pvpi = settings.pvpiHelpline || PVPI_HELPLINE;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader settings={settings} />

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-sand bg-white p-6 shadow-xs sm:p-8">
          <h1 className="font-serif text-3xl font-bold text-forest sm:text-4xl">
            Grievance Redressal &amp; Customer Support
          </h1>
          <p className="mt-2 text-sm text-muted">
            Under the Consumer Protection (E-Commerce) Rules, 2020 and the DPDP Act, 2023, every
            customer complaint and data privacy request is logged and tracked here.
          </p>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl bg-ivory p-5 space-y-2 text-sm">
              <div className="flex items-center gap-2 font-bold text-forest">
                <UserCheck className="h-4 w-4 text-gold" /> Designated Grievance Officer
              </div>
              <div className="font-semibold">{settings.grievanceName}</div>
              <div className="text-xs text-muted">{settings.grievanceDesignation}</div>
              <div className="flex items-center gap-2 text-xs">
                <Mail className="h-3.5 w-3.5 text-gold" />
                <a href={`mailto:${settings.grievanceEmail}`} className="hover:underline">
                  {settings.grievanceEmail}
                </a>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <Phone className="h-3.5 w-3.5 text-gold" /> {settings.grievancePhone}
              </div>
              <div className="flex items-start gap-2 text-xs text-muted">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" />
                <span>{settings.grievanceAddress || `${settings.address}, ${settings.cityStatePin}`}</span>
              </div>
            </div>

            <div className="space-y-3">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950">
                <div className="flex items-center gap-1.5 font-bold">
                  <Clock className="h-4 w-4" /> Statutory Resolution Timeline
                </div>
                <ul className="mt-1.5 list-disc pl-4 space-y-0.5">
                  <li><strong>48 Hours:</strong> Ticket acknowledgment</li>
                  <li><strong>30 Days:</strong> Final resolution &amp; written update</li>
                </ul>
              </div>
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
                <div className="flex items-center gap-1.5 font-bold">
                  <ShieldAlert className="h-4 w-4" /> Adverse Drug Reaction (Side Effects)?
                </div>
                <p className="mt-1">
                  Report directly to CDSCO / PvPI National Toll-Free Helpline:{" "}
                  <strong className="text-sm">{pvpi}</strong>
                </p>
              </div>
            </div>
          </div>
        </div>

        <GrievanceForm />
      </main>

      <SiteFooter settings={settings} />
    </div>
  );
}
