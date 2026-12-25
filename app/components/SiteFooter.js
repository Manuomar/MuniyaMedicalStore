import Link from "next/link";
import { Phone, Mail, MapPin, Clock, Lock } from "lucide-react";
import { PVPI_HELPLINE } from "../../lib/constants";

export default function SiteFooter({ settings }) {
  const storeName = settings?.storeName || "Muniya Medical Store";
  const pvpi = settings?.pvpiHelpline || PVPI_HELPLINE;
  const pharmacist = settings?.pharmacists?.[0];

  return (
    <footer className="mt-auto border-t border-gray-200 bg-white text-gray-600 noprint">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.jpg"
                alt={storeName}
                className="h-10 w-10 rounded-lg border border-gray-200 object-cover"
              />
              <div>
                <h2 className="text-base font-bold text-gray-900">{storeName}</h2>
                <p className="text-xs text-gray-500">{settings?.legalName}</p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-gray-600">
              Licensed retail pharmacy supplying genuine medicines under Registered Pharmacist
              supervision. Schedule X / narcotic drugs are not sold online.
            </p>
            <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-900">
              <div className="font-semibold">Report Side Effects (PvPI ADR)</div>
              <div className="text-gray-600">
                Toll-Free:{" "}
                <a href={`tel:${pvpi}`} className="font-semibold text-forest hover:underline">
                  {pvpi}
                </a>
              </div>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <h3 className="text-sm font-bold text-gray-900">Quick Links</h3>
            <ul className="space-y-2">
              <li><Link href="/" className="hover:text-gray-900 hover:underline">Home</Link></li>
              <li><Link href="/medicines" className="hover:text-gray-900 hover:underline">All Medicines</Link></li>
              <li><Link href="/about" className="hover:text-gray-900 hover:underline">About &amp; Licenses</Link></li>
              <li><Link href="/contact" className="hover:text-gray-900 hover:underline">Contact &amp; Location</Link></li>
              <li><Link href="/compliance" className="hover:text-gray-900 hover:underline">Public Compliance &amp; Stock</Link></li>
              <li><Link href="/account" className="hover:text-gray-900 hover:underline">My Account &amp; Orders</Link></li>
            </ul>
          </div>

          <div className="space-y-3 text-xs">
            <h3 className="text-sm font-bold text-gray-900">Contact &amp; Licenses</h3>
            <ul className="space-y-2">
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" />
                <span>{settings?.address}, {settings?.cityStatePin}</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 shrink-0 text-forest" />
                <a href={`tel:${(settings?.phone || "").replace(/\s+/g, "")}`} className="font-medium text-gray-900 hover:underline">
                  {settings?.phone}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 shrink-0 text-forest" />
                <a href={`mailto:${settings?.email}`} className="break-all hover:underline">
                  {settings?.email}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 shrink-0 text-forest" />
                <span>{settings?.timings}</span>
              </li>
            </ul>
            <div className="border-t border-gray-200 pt-2 text-[11px] leading-relaxed">
              <div><strong>DL 20:</strong> {settings?.drugLicense20} · <strong>DL 21:</strong> {settings?.drugLicense21}</div>
              <div><strong>GSTIN:</strong> <span className="font-mono">{settings?.gstin}</span></div>
              {pharmacist?.name && <div><strong>Pharmacist:</strong> {pharmacist.name}</div>}
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <h3 className="text-sm font-bold text-gray-900">Legal &amp; Policies</h3>
            <ul className="space-y-2">
              <li><Link href="/policies/privacy" className="hover:text-gray-900 hover:underline">Privacy Policy (DPDP Act 2023)</Link></li>
              <li><Link href="/policies/terms" className="hover:text-gray-900 hover:underline">Terms &amp; Conditions</Link></li>
              <li><Link href="/policies/returns" className="hover:text-gray-900 hover:underline">Returns, Refund &amp; Cancellation</Link></li>
              <li><Link href="/policies/grievance" className="hover:text-gray-900 hover:underline">Grievance Redressal Officer</Link></li>
            </ul>
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-2.5 text-[11px] leading-snug">
              <div className="font-semibold text-gray-900">Grievance Officer: {settings?.grievanceName}</div>
              <div>{settings?.grievanceEmail}</div>
              <div className="mt-0.5 text-gray-500">Ack: 48 hrs · Resolution: 30 days</div>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-gray-200 pt-6 text-xs text-gray-500 sm:flex-row">
          <div>
            © {new Date().getFullYear()} {settings?.legalName || storeName}. All prices inclusive of applicable GST.
          </div>
          <Link
            href="/admin/login"
            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
          >
            <Lock className="h-3 w-3" /> Admin Login
          </Link>
        </div>
      </div>
    </footer>
  );
}
