import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db, getSafeSettings } from "../../../lib/db";
import { userEmail } from "../../../lib/auth";
import { formatDateIN, formatINR } from "../../../lib/validate";
import PrintButton from "./PrintButton";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Personal Data Report (PDF) — Muniya Medical Store",
};

export default async function ExportDataPdfPage() {
  const email = await userEmail((await cookies()).get("user")?.value);
  if (!email) redirect("/account");

  const [store, settings] = await Promise.all([db(), getSafeSettings()]);
  const [user, orders] = await Promise.all([
    store.findPublicUserByEmail(email),
    store.ordersFor(email),
  ]);

  const exportedAt = formatDateIN(new Date(), true);

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 noprint">
        <Link href="/account" className="text-sm font-semibold text-forest hover:underline">
          ← Back to My Account
        </Link>
        <div className="flex items-center gap-3">
          <span className="hidden text-xs text-gray-500 sm:inline">
            Select &ldquo;Save as PDF&rdquo; in the print dialog
          </span>
          <PrintButton />
        </div>
      </div>

      <article className="print-sheet rounded-2xl border border-gray-200 bg-white p-6 text-xs text-gray-800 sm:p-10 sm:text-sm space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-forest pb-4">
          <div className="flex items-start gap-3">
            <img
              src="/logo.jpg"
              alt={settings.storeName}
              className="h-12 w-12 rounded-lg border border-gray-200 object-cover"
            />
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{settings.storeName}</h1>
              <p className="text-xs text-gray-500">{settings.legalName}</p>
              <p className="text-xs text-gray-500">DL: {settings.drugLicense20} / {settings.drugLicense21}</p>
            </div>
          </div>
          <div className="text-left sm:text-right text-xs space-y-0.5">
            <div className="font-bold uppercase tracking-wide text-forest">
              Personal Data Report (DPDP Act, 2023)
            </div>
            <div>Generated: {exportedAt}</div>
            <div>Account: {email}</div>
          </div>
        </header>

        <section className="space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-forest">
            Profile Summary
          </h2>
          <dl className="grid gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-gray-500">Full Name</dt>
              <dd className="font-semibold text-gray-900">{user?.name || "—"}</dd>
            </div>
            <div>
              <dt className="text-gray-500">Email Address</dt>
              <dd className="font-semibold text-gray-900">{email}</dd>
            </div>
            <div>
              <dt className="text-gray-500">Mobile Number</dt>
              <dd className="font-semibold text-gray-900">{user?.phone || "Not provided"}</dd>
            </div>
            <div>
              <dt className="text-gray-500">Default Delivery Address</dt>
              <dd className="font-semibold text-gray-900">{user?.address || "Not saved"}</dd>
            </div>
          </dl>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-forest">
            Order History ({orders.length})
          </h2>
          {orders.length === 0 ? (
            <p className="rounded-xl border border-dashed border-gray-200 p-4 text-xs text-gray-500">
              No orders recorded for this account.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-gray-200">
              <table className="min-w-full border-collapse text-left text-xs">
                <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-700">
                  <tr>
                    <th className="p-2.5">Invoice</th>
                    <th className="p-2.5">Date</th>
                    <th className="p-2.5">Items</th>
                    <th className="p-2.5">Delivery Address</th>
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {orders.map((o) => (
                    <tr key={String(o._id)}>
                      <td className="p-2.5 font-mono font-semibold whitespace-nowrap">
                        {o.invoiceNo || String(o._id).slice(-8)}
                      </td>
                      <td className="p-2.5 whitespace-nowrap">{formatDateIN(o.createdAt)}</td>
                      <td className="p-2.5">
                        {(o.items || []).map((i) => `${i.name} × ${i.qty}`).join(", ")}
                      </td>
                      <td className="p-2.5 text-gray-600">{o.address}</td>
                      <td className="p-2.5 whitespace-nowrap font-medium">{o.status}</td>
                      <td className="p-2.5 text-right font-bold tabular-nums whitespace-nowrap">
                        {formatINR(o.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <footer className="border-t border-gray-200 pt-4 text-[11px] leading-relaxed text-gray-500">
          <strong>Statutory Retention Notice:</strong> Under the Drugs and Cosmetics Rules, 1945
          (Rule 65) and Indian GST law, tax invoices and Schedule H1 dispensing register entries are
          retained for a minimum of 3 years. For data correction or erasure requests, contact our
          Grievance Officer at <strong>{settings.grievanceEmail}</strong>.
        </footer>
      </article>
    </main>
  );
}
