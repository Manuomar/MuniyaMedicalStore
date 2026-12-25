"use client";
import { useState } from "react";
import Link from "next/link";
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  AlertTriangle,
  ShieldCheck,
  ReceiptIndianRupee,
  Landmark,
  BookOpenCheck,
  ArrowLeft,
} from "lucide-react";

export default function AdminLogin() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
      });
      if (r.ok) {
        location.href = "/admin";
      } else {
        const j = await r.json().catch(() => ({}));
        setError(j.error || "Sign in failed. Please check your credentials.");
      }
    } catch {
      setError("Network error. Please try again.");
    }
    setBusy(false);
  }

  return (
    <main className="bg-medical-cross flex min-h-screen items-center justify-center p-4 sm:p-6">
      <div className="relative w-full max-w-4xl overflow-hidden rounded-[28px] bg-forest p-6 text-white shadow-2xl shadow-forest/20 sm:p-8 lg:p-10">
        {/* Subtle ambient emerald highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-400/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-teal-300/10 blur-3xl"
        />

        <div className="relative grid items-center gap-8 lg:grid-cols-12">
          {/* Left ERP Showcase */}
          <div className="space-y-5 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold text-emerald-100">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" /> Staff ERP Console
            </div>

            <div className="flex items-center gap-3.5">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-white p-0.5 shadow-md">
                <img
                  src="/logo.jpg"
                  alt="Muniya Medical Store"
                  className="h-full w-full rounded-[14px] object-cover"
                />
              </div>
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  Muniya ERP
                </h1>
                <p className="text-xs text-emerald-100/80">
                  Muniya Medical Store · Admin Control Center
                </p>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-emerald-50/85">
              Manage counter POS billing, online orders, purchase stock with margin calculations,
              Schedule H1 registers, and CA-ready GST reports securely.
            </p>

            <div className="grid gap-2.5 pt-1 sm:grid-cols-2 lg:grid-cols-1">
              {[
                { Icon: ReceiptIndianRupee, text: "Counter POS & thermal/A4 GST billing" },
                { Icon: Landmark, text: "GSTR-1 JSON, Excel & CA export center" },
                { Icon: BookOpenCheck, text: "Audit-logged staff & H1 compliance" },
              ].map(({ Icon, text }) => (
                <div
                  key={text}
                  className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-xs font-medium text-white backdrop-blur-xs"
                >
                  <Icon className="h-4 w-4 shrink-0 text-emerald-300" />
                  <span>{text}</span>
                </div>
              ))}
            </div>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-200 transition hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Live Storefront
            </Link>
          </div>

          {/* Right Sign-In Card */}
          <div className="lg:col-span-6">
            <div className="space-y-5 rounded-[22px] bg-white p-6 text-gray-900 shadow-2xl shadow-black/25 sm:p-7">
              <div className="space-y-1">
                <h2 className="text-xl font-extrabold text-gray-900">Admin Sign In</h2>
                <p className="text-xs text-gray-500">
                  Authorized personnel only · All sessions are audit-logged
                </p>
              </div>

              <form onSubmit={submit} className="space-y-4">
                <label className="block space-y-1.5 text-xs font-semibold text-gray-800">
                  Admin Email
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                    <input
                      name="email"
                      type="email"
                      placeholder="admin@example.com"
                      required
                      autoComplete="username"
                      className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-3.5 text-sm font-normal text-gray-900 transition focus:border-forest focus:bg-white"
                    />
                  </div>
                </label>

                <label className="block space-y-1.5 text-xs font-semibold text-gray-800">
                  Password
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                    <input
                      name="password"
                      type={showPw ? "text" : "password"}
                      placeholder="••••••••••••"
                      required
                      autoComplete="current-password"
                      className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-10 text-sm font-normal text-gray-900 transition focus:border-forest focus:bg-white"
                    />
                    <button
                      type="button"
                      aria-label={showPw ? "Hide password" : "Show password"}
                      onClick={() => setShowPw((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-forest"
                    >
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </label>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-full bg-forest py-3 text-sm font-semibold text-white shadow-md shadow-forest/20 transition hover:bg-forest-light disabled:opacity-60"
                >
                  {busy ? "Signing in..." : "Sign in to Admin ERP"}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
