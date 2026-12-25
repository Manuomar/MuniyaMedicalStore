import Link from "next/link";
import { cookies } from "next/headers";
import {
  FileText,
  Download,
  ShoppingBag,
  ShieldCheck,
  Package,
  Clock,
  CheckCircle2,
  IndianRupee,
  ArrowRight,
  Truck,
  FileCheck2,
  Phone,
  MapPin,
} from "lucide-react";
import { db, getSafeSettings } from "../../lib/db";
import { userEmail } from "../../lib/auth";
import { formatDateIN, formatINR } from "../../lib/validate";
import SiteHeader from "../components/SiteHeader";
import SiteFooter from "../components/SiteFooter";
import { NotchHeroContainer } from "../components/NotchDecor";
import Login from "./Login";
import ProfileCard from "./ProfileCard";
import CancelOrderButton from "./CancelOrderButton";
import OrderTracker from "../components/OrderTracker";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "My Account & Orders — Muniya Medical Store",
};

const STATUS_STYLE = {
  Pending: "bg-amber-50 text-amber-800 border-amber-200",
  "Awaiting Rx": "bg-orange-50 text-orange-800 border-orange-200",
  Processing: "bg-blue-50 text-blue-800 border-blue-200",
  "Out for Delivery": "bg-indigo-50 text-indigo-800 border-indigo-200",
  Delivered: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Cancelled: "bg-stone-100 text-stone-600 border-stone-200",
};

function initialsFrom(name, email) {
  const src = (name || "").trim();
  if (src) {
    const parts = src.split(/\s+/).filter(Boolean);
    return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : src.slice(0, 2)).toUpperCase();
  }
  return (email || "U").slice(0, 2).toUpperCase();
}

export default async function AccountPage() {
  const [settings, email] = await Promise.all([
    getSafeSettings(),
    cookies().then((c) => userEmail(c.get("user")?.value)),
  ]);

  if (!email) {
    return (
      <div className="flex min-h-screen flex-col bg-white">
        <NotchHeroContainer settings={settings}>
          <SiteHeader settings={settings} embedded />
          <section className="px-5 pb-10 pt-6 sm:px-8 sm:pb-12 lg:px-12">
            <div className="grid items-center gap-10 lg:grid-cols-12">
              {/* Left Benefit Showcase */}
              <div className="space-y-6 lg:col-span-6">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold text-emerald-100">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" /> Secure Customer Portal
                </div>
                <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-5xl">
                  Manage your orders &amp; prescriptions in one place
                </h1>
                <p className="max-w-lg text-sm leading-relaxed text-emerald-50/85 sm:text-base">
                  Sign in with your password or one-time email OTP to track live orders, download
                  Rule 65 GST Cash Memos, and export your data anytime.
                </p>
                <div className="grid gap-3 pt-1 sm:grid-cols-2">
                  {[
                    { Icon: Truck, title: "Live Order Tracking", desc: "Step-by-step status updates" },
                    { Icon: FileCheck2, title: "Instant GST Invoices", desc: "Download bills with batch & expiry" },
                    { Icon: Download, title: "PDF Data Export", desc: "DPDP Act 2023 compliant" },
                    { Icon: ShieldCheck, title: "Protected Access", desc: "Encrypted password & OTP login" },
                  ].map(({ Icon, title, desc }) => (
                    <div
                      key={title}
                      className="flex items-start gap-3 rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-xs"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-emerald-200">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white">{title}</div>
                        <div className="mt-0.5 text-[11px] text-emerald-50/75">{desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Auth Card */}
              <div className="lg:col-span-6">
                <Login />
              </div>
            </div>
          </section>
        </NotchHeroContainer>

        <main className="bg-medical-cross flex-1 py-8" />
        <SiteFooter settings={settings} />
      </div>
    );
  }

  let orders = [];
  let profile = { email, name: "", phone: "", address: "" };
  let dbErr = null;
  try {
    const store = await db();
    const [u, o] = await Promise.all([
      store.findPublicUserByEmail(email),
      store.ordersFor(email),
    ]);
    if (u) {
      profile = {
        email: u.email || email,
        name: u.name || "",
        phone: u.phone || "",
        address: u.address || "",
      };
    }
    orders = Array.isArray(o) ? o : [];
  } catch {
    dbErr = "Unable to load account details right now. Please try again later.";
  }

  const totalOrders = orders.length;
  const activeOrders = orders.filter((o) =>
    ["Pending", "Awaiting Rx", "Processing", "Out for Delivery"].includes(o.status)
  ).length;
  const deliveredOrders = orders.filter((o) => o.status === "Delivered").length;
  const totalSpent = orders
    .filter((o) => o.status !== "Cancelled")
    .reduce((sum, o) => sum + Number(o.total || 0), 0);
  const avatarText = initialsFrom(profile.name, email);

  return (
    <div className="flex min-h-screen flex-col bg-white">
      {/* Fused Signature Notch Header + Emerald Profile Dashboard Hero */}
      <NotchHeroContainer settings={settings}>
        <SiteHeader settings={settings} embedded />
        <section className="px-5 pb-8 pt-6 sm:px-8 sm:pb-10 lg:px-12">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            {/* Avatar + Greeting */}
            <div className="flex flex-wrap items-center gap-4 sm:gap-5">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white text-xl font-extrabold tracking-tight text-forest shadow-lg shadow-black/15 sm:h-20 sm:w-20 sm:text-2xl">
                {avatarText}
              </div>
              <div className="min-w-0 space-y-1.5">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-0.5 text-[11px] font-semibold text-emerald-100">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" aria-hidden="true" />
                  Customer Account
                </div>
                <h1 className="truncate text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  {profile.name ? `Welcome, ${profile.name}` : "My Account & Orders"}
                </h1>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-emerald-50/85">
                  <span className="truncate">{email}</span>
                  {profile.phone && (
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Phone className="h-3 w-3 text-emerald-300" /> {profile.phone}
                    </span>
                  )}
                  {profile.address && (
                    <span className="hidden max-w-xs items-center gap-1 truncate sm:inline-flex">
                      <MapPin className="h-3 w-3 shrink-0 text-emerald-300" /> {profile.address}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Hero Actions */}
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/account/export"
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-forest shadow-sm transition hover:bg-mint-soft"
              >
                <Download className="h-3.5 w-3.5" /> Export Data (PDF)
              </Link>
              <Login loggedIn variant="hero" />
            </div>
          </div>

          {/* 4 Elevated KPI Summary Cards */}
          <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              {
                label: "Total Orders",
                value: totalOrders,
                Icon: Package,
                tint: "from-mint-soft/80 to-white",
                badge: "bg-forest text-white",
              },
              {
                label: "Active / Pending",
                value: activeOrders,
                Icon: Clock,
                tint: "from-amber-50 to-white",
                badge: "bg-amber-500 text-white",
              },
              {
                label: "Delivered",
                value: deliveredOrders,
                Icon: CheckCircle2,
                tint: "from-emerald-50 to-white",
                badge: "bg-emerald-600 text-white",
              },
              {
                label: "Total Spent",
                value: formatINR(totalSpent),
                Icon: IndianRupee,
                tint: "from-sky-50 to-white",
                badge: "bg-sky-600 text-white",
              },
            ].map(({ label, value, Icon, tint, badge }) => (
              <div
                key={label}
                className={`card-lift relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border border-white/60 bg-gradient-to-br ${tint} p-4 text-gray-900 shadow-lg shadow-black/15`}
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                    {label}
                  </div>
                  <div className="mt-1 truncate text-xl font-extrabold tracking-tight text-gray-900 tabular-nums sm:text-2xl">
                    {value}
                  </div>
                </div>
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-xs ${badge}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            ))}
          </div>
        </section>
      </NotchHeroContainer>

      {/* Main 2-Column Content Grid */}
      <main className="bg-medical-cross flex-1 py-10">
        <div className="mx-auto w-full max-w-[1380px] space-y-6 px-4 sm:px-6 lg:px-8">
          {dbErr && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              {dbErr}
            </div>
          )}

          <div className="grid items-start gap-6 lg:grid-cols-12">
            {/* Left Sidebar: Edit Profile + Privacy Card */}
            <div className="space-y-5 lg:col-span-4">
              <ProfileCard initialProfile={profile} />

              <div className="rounded-2xl border border-emerald-100 bg-mint-soft/70 p-5 text-xs leading-relaxed text-gray-700 shadow-xs">
                <div className="flex items-center gap-2 font-bold text-forest">
                  <ShieldCheck className="h-4 w-4 shrink-0" /> DPDP Act 2023 Privacy
                </div>
                <p className="mt-2">
                  You can export your complete account data as a PDF report anytime, or contact our{" "}
                  <Link href="/policies/grievance" className="font-semibold text-forest underline">
                    Grievance / Privacy Officer
                  </Link>{" "}
                  for correction or erasure.
                </p>
                <p className="mt-1.5 text-[11px] text-gray-500">
                  Statutory GST invoices and Schedule H1 registers are retained for 3+ years per
                  Indian law.
                </p>
              </div>
            </div>

            {/* Right Main Column: Order History */}
            <section className="space-y-4 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    Order History{" "}
                    <span className="ml-1 rounded-full bg-mint-soft px-2.5 py-0.5 text-xs font-bold text-forest tabular-nums">
                      {orders.length}
                    </span>
                  </h2>
                  <p className="text-xs text-gray-500">
                    Live verification status, pharmacist notes, and GST Cash Memos.
                  </p>
                </div>
                <Link
                  href="/medicines"
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-4 py-2 text-xs font-semibold text-forest transition hover:bg-mint-soft"
                >
                  New Order <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {!orders.length ? (
                <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-12 text-center shadow-xs">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-mint-soft text-forest">
                    <ShoppingBag className="h-7 w-7" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-gray-900">No orders yet</h3>
                  <p className="mx-auto mt-1 max-w-sm text-sm text-gray-500">
                    Browse our verified pharmacy catalog or upload a prescription to place your
                    first order.
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                    <Link
                      href="/medicines"
                      className="inline-flex items-center gap-1.5 rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-forest-light"
                    >
                      Shop Medicines <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      href="/medicines?rx=1"
                      className="inline-flex items-center gap-1.5 rounded-full border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-800 hover:bg-gray-50"
                    >
                      Upload Prescription
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((o) => (
                    <article
                      key={String(o._id)}
                      className="card-lift space-y-3.5 rounded-2xl border border-gray-200 bg-white p-5 shadow-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-lg bg-gray-100 px-2.5 py-0.5 font-mono text-xs font-bold text-gray-900">
                              {o.invoiceNo || `ID: ${String(o._id).slice(-8)}`}
                            </span>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                                STATUS_STYLE[o.status] || "bg-stone-100 text-stone-700"
                              }`}
                            >
                              {o.status}
                            </span>
                            {o.rxRequired && (
                              <span className="rounded-full bg-mint-soft px-2.5 py-0.5 text-xs font-semibold text-forest">
                                Rx: {o.rxStatus || "Pending"}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-gray-500">
                            {formatDateIN(o.createdAt, true)} · {o.name} · {o.phone}
                          </p>
                        </div>
                        <div className="text-right">
                          <div className="text-lg font-extrabold text-gray-900 tabular-nums">
                            {formatINR(o.total)}
                          </div>
                          <div className="text-[11px] font-medium text-gray-500">
                            {o.paymentMethod || "Cash on Delivery"}
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl bg-gray-50 px-3.5 py-2.5 text-xs font-medium text-gray-800">
                        {(o.items || []).map((i) => `${i.name} × ${i.qty}`).join(" · ")}
                      </div>

                      <div className="rounded-xl border border-gray-100 bg-white p-3.5">
                        <OrderTracker order={o} />
                      </div>

                      {o.rxNote && (
                        <p className="rounded-xl border border-amber-100 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-900">
                          <strong>Pharmacist Note:</strong> {o.rxNote}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3">
                        <span className="max-w-md truncate text-xs text-gray-500">
                          {o.address}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          {["Pending", "Awaiting Rx"].includes(o.status) && (
                            <CancelOrderButton
                              orderId={String(o._id)}
                              invoiceNo={o.invoiceNo || `ID ${String(o._id).slice(-8)}`}
                            />
                          )}
                          <Link
                            href={`/receipt/${o._id}`}
                            className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-2 text-xs font-semibold text-white transition hover:bg-forest-light"
                          >
                            <FileText className="h-3.5 w-3.5" /> View GST Cash Memo
                          </Link>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      <SiteFooter settings={settings} />
    </div>
  );
}
