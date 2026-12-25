import Link from "next/link";
import { getSafeSettings } from "../../../lib/db";
import { POLICY_VERSION } from "../../../lib/constants";
import SiteHeader from "../../components/SiteHeader";
import SiteFooter from "../../components/SiteFooter";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Terms & Conditions — Muniya Medical Store",
  description:
    "Terms and Conditions governing use of Muniya Medical Store, online ordering, prescriptions, pricing, delivery, and customer responsibilities.",
};

export default async function TermsPage() {
  const settings = await getSafeSettings();
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <SiteHeader settings={settings} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
        <article className="space-y-6 rounded-2xl border border-gray-200 bg-white p-6 text-sm leading-relaxed text-gray-800 sm:p-10">
          <div className="border-b border-gray-200 pb-4">
            <h1 className="text-3xl font-bold text-gray-900">Terms &amp; Conditions</h1>
            <p className="mt-1 text-xs text-gray-500">
              Version: {POLICY_VERSION} · {settings.legalName} · DL {settings.drugLicense20} / {settings.drugLicense21}
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-gray-900">1. Acceptance of Terms</h2>
            <p>
              By accessing or placing an order on this website, you agree to be bound by these Terms
              &amp; Conditions, our{" "}
              <Link href="/policies/privacy" className="font-semibold text-forest underline">
                Privacy Policy
              </Link>
              , and our{" "}
              <Link href="/policies/returns" className="font-semibold text-forest underline">
                Returns &amp; Cancellation Policy
              </Link>
              . If you do not agree, please discontinue use of this website.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-gray-900">2. Eligibility &amp; Account Security</h2>
            <p>
              You must be at least 18 years old (or acting under the supervision of a parent/legal
              guardian) to place orders. You are responsible for maintaining the confidentiality of
              your account password and OTP codes, and for all activities performed under your
              account.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-gray-900">3. Prescription Medicines (Schedule H &amp; H1)</h2>
            <p>
              Schedule H and H1 medicines are dispensed strictly against a valid prescription issued
              by a Registered Medical Practitioner (RMP). Prescriptions must clearly display the
              patient&apos;s name, doctor&apos;s name, medicine details, dosage, and date. Our
              Registered Pharmacist reserves the right to reject unclear, altered, expired, or
              invalid prescriptions.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-gray-900">4. Schedule X &amp; Controlled Substances</h2>
            <p>
              Schedule X, narcotic, psychotropic, and NDPS Act controlled substances are strictly
              prohibited from online ordering and home delivery.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-gray-900">5. Pricing, DPCO &amp; GST</h2>
            <p>
              All listed prices are in Indian Rupees (INR) and inclusive of applicable GST. No
              medicine is sold above printed MRP or DPCO ceiling price. The complete payable total
              (subtotal plus any delivery charge) is displayed transparently before checkout.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-gray-900">6. Orders, Delivery &amp; Payment</h2>
            <p>
              Orders are confirmed subject to stock availability and prescription verification (for
              Rx items). Payment is accepted via Cash on Delivery (COD) unless otherwise noted. A
              Rule 65 Cash Memo / GST Tax Invoice is issued with every order.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-gray-900">7. Returns, Refunds &amp; Cancellations</h2>
            <p>
              Delivered medicines are generally non-returnable for patient safety, except in cases
              of damaged, tampered, expired, or wrong items reported within 48 hours. See our full{" "}
              <Link href="/policies/returns" className="font-semibold text-forest underline">
                Returns, Refund &amp; Cancellation Policy
              </Link>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-gray-900">8. Medical Disclaimer &amp; Advertising Compliance</h2>
            <p>
              Information on this website is provided for general reference only and does not replace
              professional medical advice. We make no misleading cure claims (Drugs &amp; Magic
              Remedies Act, 1954) and do not promote or advertise Schedule H/H1/X medicines (Rule
              65(22)).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-gray-900">9. Limitation of Liability &amp; Intellectual Property</h2>
            <p>
              All logos, text, and layouts on this site belong to {settings.legalName}. To the
              extent permitted by law, the pharmacy shall not be liable for indirect damages arising
              from misuse of medicines contrary to a physician&apos;s instructions.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-gray-900">10. Governing Law &amp; Grievance Redressal</h2>
            <p>
              These terms are governed by the laws of India. For complaints or disputes, contact our
              designated Grievance Officer via the{" "}
              <Link href="/policies/grievance" className="font-semibold text-forest underline">
                Grievance Portal
              </Link>{" "}
              or call <strong>{settings.phone}</strong>.
            </p>
          </section>

          <div className="border-t border-gray-200 pt-4 text-xs text-gray-500">
            <Link href="/compliance" className="font-semibold text-forest underline">
              View Public Drug Licenses, Pharmacist Roster &amp; Weekly Stock →
            </Link>
          </div>
        </article>
      </main>
      <SiteFooter settings={settings} />
    </div>
  );
}
