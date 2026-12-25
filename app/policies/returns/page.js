import Link from "next/link";
import { getSafeSettings } from "../../../lib/db";
import SiteHeader from "../../components/SiteHeader";
import SiteFooter from "../../components/SiteFooter";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Returns, Refund & Cancellation Policy — Muniya Medical Store",
};

export default async function ReturnsPage() {
  const settings = await getSafeSettings();
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <SiteHeader settings={settings} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
        <article className="space-y-6 rounded-2xl border border-gray-200 bg-white p-6 sm:p-10 text-sm leading-relaxed text-gray-800">
          <div className="border-b border-gray-200 pb-4">
            <h1 className="text-3xl font-bold text-gray-900">
              Returns, Refund &amp; Cancellation Policy
            </h1>
            <p className="mt-1 text-xs text-gray-500">Consumer Protection (E-Commerce) Rules, 2020 Compliant</p>
          </div>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-gray-900">1. Non-Returnable Standard for Medicines</h2>
            <p>
              Due to patient safety and storage/temperature-control regulations, delivered
              prescription and sealed medicines are generally non-returnable.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-gray-900">2. Eligible Return / Replacement Exceptions</h2>
            <p>Within 48 hours of delivery (with invoice and photo proof), free replacement or refund applies for:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Damaged or tampered packaging upon delivery</li>
              <li>Wrong medicine or incorrect quantity supplied</li>
              <li>Expired item delivered by mistake</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-gray-900">3. Order Cancellation</h2>
            <p>
              Orders may be cancelled without penalty prior to dispatch by calling{" "}
              <strong>{settings.phone}</strong> or submitting a request via the{" "}
              <Link href="/policies/grievance" className="font-semibold text-forest underline">
                Grievance Portal
              </Link>
              . Cash on Delivery orders incur no cancellation fee.
            </p>
          </section>

          <section className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-xs">
            <strong>Refund Timeline:</strong> Approved refunds are processed within 5–7 business
            days via UPI, bank transfer, or cash.
          </section>
        </article>
      </main>
      <SiteFooter settings={settings} />
    </div>
  );
}
