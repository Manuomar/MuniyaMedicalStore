"use client";
import Link from "next/link";
import {
  LayoutDashboard,
  Pill,
  ShoppingBag,
  FileUp,
  BookOpenCheck,
  MessageSquareWarning,
  Settings,
  QrCode,
  ScrollText,
  LogOut,
  ExternalLink,
} from "lucide-react";

export const ADMIN_TABS = [
  { id: "overview", label: "Overview", Icon: LayoutDashboard },
  { id: "products", label: "Products", Icon: Pill },
  { id: "orders", label: "Orders & Rx", Icon: ShoppingBag },
  { id: "inquiries", label: "Rx Inquiries", Icon: FileUp },
  { id: "h1", label: "Schedule H1", Icon: BookOpenCheck },
  { id: "grievances", label: "Grievances", Icon: MessageSquareWarning },
  { id: "settings", label: "Settings", Icon: Settings },
  { id: "qr", label: "QR Standee", Icon: QrCode },
  { id: "audit", label: "Audit Log", Icon: ScrollText },
];

export default function AdminSidebar({ tab, setTab, awaitingRx, openGrievances, onLogout }) {
  return (
    <aside className="border-b border-sand bg-white text-ink lg:min-h-screen lg:w-60 lg:shrink-0 lg:border-b-0 lg:border-r noprint">
      <div className="flex items-center justify-between gap-3 border-b border-sand px-4 py-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src="/logo.jpg"
            alt="Logo"
            className="h-9 w-9 rounded-lg border border-sand object-cover"
          />
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-ink">Muniya Admin</div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-muted">
              Store Manager
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="rounded-lg p-2 text-muted hover:bg-cream hover:text-ink lg:hidden"
          title="Log out"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex gap-1 overflow-x-auto p-2 lg:flex-col lg:p-2.5" aria-label="Admin sections">
        {ADMIN_TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold transition sm:text-[13px] ${
              tab === id
                ? "bg-forest text-white"
                : "text-muted hover:bg-cream hover:text-ink"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{label}</span>
            {id === "orders" && awaitingRx > 0 && (
              <span className="ml-auto rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                {awaitingRx}
              </span>
            )}
            {id === "grievances" && openGrievances > 0 && (
              <span className="ml-auto rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                {openGrievances}
              </span>
            )}
          </button>
        ))}
      </nav>

      <div className="mt-auto hidden space-y-1 border-t border-sand p-2.5 lg:block">
        <Link
          href="/"
          target="_blank"
          className="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-muted hover:bg-cream hover:text-ink"
        >
          View Live Store <ExternalLink className="h-3.5 w-3.5" />
        </Link>
        <Link
          href="/compliance"
          target="_blank"
          className="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-muted hover:bg-cream hover:text-ink"
        >
          Public Compliance <ExternalLink className="h-3.5 w-3.5" />
        </Link>
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
        >
          <LogOut className="h-3.5 w-3.5" /> Log out
        </button>
      </div>
    </aside>
  );
}
