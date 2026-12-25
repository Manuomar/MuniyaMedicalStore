import Link from "next/link";
import { getSafeSettings } from "../../../lib/db";
import { POLICY_VERSION } from "../../../lib/constants";
import SiteHeader from "../../components/SiteHeader";
import SiteFooter from "../../components/SiteFooter";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Privacy Policy (DPDP Act 2023) — Muniya Medical Store",
};

export default async function PrivacyPage() {
  const settings = await getSafeSettings();
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <SiteHeader settings={settings} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
        <article className="space-y-6 rounded-2xl border border-gray-200 bg-white p-6 sm:p-10 text-sm leading-relaxed text-gray-800">
          <div className="border-b border-gray-200 pb-4">
            <h1 className="text-3xl font-bold text-gray-900">
              Privacy Notice (DPDP Act, 2023)
            </h1>
            <p className="mt-1 text-xs text-gray-500">
              Version: {POLICY_VERSION} · Data Fiduciary: {settings.legalName}
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-gray-900">1. What Data We Collect</h2>
            <p>
              We collect only essential information: your name, email address (for sign-in and
              receipts), mobile number, delivery address, order details, and — for Schedule H/H1
              medicines — your doctor&apos;s prescription file and prescriber name/address. We do
              not use third-party advertising trackers.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-gray-900">2. Purpose &amp; Consent</h2>
            <p>
              Your data is processed solely to fulfill orders, verify prescriptions through our
              Registered Pharmacist, generate GST invoices and statutory Schedule H1 registers, and
              communicate order updates. Explicit consent is captured on signup, checkout, and
              grievance forms.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-gray-900">3. Security &amp; Data Localization</h2>
            <p>
              Prescription files are stored in authenticated private storage with no public URL.
              Only authorized Admin / Registered Pharmacist accounts can access them through an
              audited download endpoint. Passwords are bcrypt-hashed and sessions use signed
              HttpOnly cookies. For production, India-region hosting (`ap-south-1` Mumbai) is
              recommended.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-gray-900">4. Your Rights (Data Principal Rights)</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>Access / Export:</strong> Download your order history as JSON from <Link href="/account" className="text-forest underline font-semibold">My Account</Link>.</li>
              <li><strong>Correction / Erasure:</strong> Submit a request to our Grievance / Data Protection Officer.</li>
              <li><strong>Consent Withdrawal:</strong> You may withdraw consent for future processing (statutory GST invoices and Schedule H1 registers are retained for 3+ years as required by law).</li>
            </ul>
          </section>

          <section className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-xs space-y-1">
            <div className="font-bold text-gray-900">Grievance &amp; Privacy Contact</div>
            <div>{settings.grievanceName} ({settings.grievanceDesignation})</div>
            <div>Email: {settings.grievanceEmail} · Phone: {settings.grievancePhone}</div>
            <div>Address: {settings.grievanceAddress || settings.address}</div>
            <Link href="/policies/grievance" className="inline-block pt-1 font-semibold text-forest underline">
              Submit a Privacy / Grievance Request →
            </Link>
          </section>
        </article>
      </main>
      <SiteFooter settings={settings} />
    </div>
  );
}
