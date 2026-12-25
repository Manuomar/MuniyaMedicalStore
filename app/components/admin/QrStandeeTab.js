"use client";
import { useEffect, useState } from "react";
import {
  Printer,
  ShieldCheck,
  AlertCircle,
  Download,
  Copy,
  Check,
  Smartphone,
  MapPin,
  Phone,
  Clock,
  FileCheck2,
  PackageCheck,
  Globe,
  ShoppingBag,
} from "lucide-react";
import { PVPI_HELPLINE } from "../../../lib/constants";

export default function QrStandeeTab({ settings }) {
  const [baseUrl, setBaseUrl] = useState("");
  const [targetType, setTargetType] = useState("compliance"); // "compliance" | "shop"
  const [theme, setTheme] = useState("emerald"); // "emerald" | "minimal"
  const [labelLang, setLabelLang] = useState("bilingual"); // "en" | "hi" | "bilingual"
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setBaseUrl(settings?.publicSiteUrl || window.location.origin);
  }, [settings?.publicSiteUrl]);

  const cleanBase = baseUrl ? baseUrl.replace(/\/$/, "") : "";
  const targetPath = targetType === "shop" ? "/medicines" : "/compliance";
  const targetUrl = cleanBase ? `${cleanBase}${targetPath}` : "";
  const qrSrc = targetUrl ? `/api/qr?url=${encodeURIComponent(targetUrl)}` : "";

  const storeName = settings?.storeName || "Muniya Medical Store";
  const proprietor = settings?.licenceHolderName || "Neeraj Gupta";
  const pharmacist = settings?.pharmacists?.[0];
  const pvpi = settings?.pvpiHelpline || PVPI_HELPLINE;
  const isEmerald = theme === "emerald";

  const copy = {
    scanTitle:
      targetType === "shop"
        ? labelLang === "hi"
          ? "ऑनलाइन दवा ऑर्डर करें"
          : labelLang === "bilingual"
            ? "SCAN TO ORDER · ऑनलाइन ऑर्डर करें"
            : "SCAN TO ORDER ONLINE"
        : labelLang === "hi"
          ? "लाइसेंस व स्टॉक सत्यापित करें"
          : labelLang === "bilingual"
            ? "SCAN TO VERIFY · स्कैन कर सत्यापित करें"
            : "SCAN TO VERIFY",
    scanSub:
      targetType === "shop"
        ? "Browse genuine medicines · Upload prescription · Local delivery"
        : "Drug Licence · Pharmacist Details · Weekly Updated Stock List",
    headline:
      targetType === "shop"
        ? labelLang === "hi"
          ? "घर बैठे असली दवाइयाँ मँगवाएँ"
          : "Order Genuine Medicines Online"
        : labelLang === "hi"
          ? "सार्वजनिक लाइसेंस व स्टॉक पोर्टल"
          : "Public Pharmacy Verification",
    badge:
      targetType === "shop"
        ? "Online Pharmacy Catalog"
        : "No Login Required · बिना लॉगिन देखें",
  };

  async function handleCopy() {
    if (!targetUrl) return;
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="space-y-6">
      {/* Control Panel (hidden during print) */}
      <div className="space-y-4 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-xs noprint">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-[260px] flex-1 space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-forest">
              Live Website URL (Printed on Standee)
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://your-domain.com"
                className="min-w-[220px] flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2 text-sm text-gray-900 focus:border-forest focus:bg-white"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy Link"}
              </button>
              {qrSrc && (
                <a
                  href={qrSrc}
                  download={`muniya-qr-${targetType}.svg`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  <Download className="h-3.5 w-3.5" /> QR SVG
                </a>
              )}
            </div>
            <p className="text-[11px] text-gray-500">
              Points directly to <code className="rounded bg-gray-100 px-1 py-0.5">{targetPath}</code>{" "}
              {targetType === "compliance"
                ? "(UP FSDA Circular FSDA/OC/2026-27/3208 — opens without login)."
                : "(Opens your online catalog & prescription upload page)."}
            </p>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-full bg-forest px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-forest-light"
          >
            <Printer className="h-4 w-4" /> Print Standee (A4 / A5)
          </button>
        </div>

        {/* Customization Pills */}
        <div className="flex flex-wrap items-center gap-4 border-t border-gray-100 pt-3.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-gray-500">Purpose:</span>
            <div className="inline-flex rounded-full border border-gray-200 bg-gray-50 p-0.5 font-semibold">
              {[
                { id: "compliance", label: "FSDA Compliance", Icon: ShieldCheck },
                { id: "shop", label: "Order Online", Icon: ShoppingBag },
              ].map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTargetType(id)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 transition ${
                    targetType === id ? "bg-forest text-white shadow-xs" : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  <Icon className="h-3 w-3" /> {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-semibold text-gray-500">Theme:</span>
            <div className="inline-flex rounded-full border border-gray-200 bg-gray-50 p-0.5 font-semibold">
              {[
                { id: "emerald", label: "Emerald Branded" },
                { id: "minimal", label: "Ink Saver (White)" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTheme(m.id)}
                  className={`rounded-full px-3 py-1 transition ${
                    theme === m.id ? "bg-forest text-white shadow-xs" : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-semibold text-gray-500">Labels:</span>
            <div className="inline-flex rounded-full border border-gray-200 bg-gray-50 p-0.5 font-semibold">
              {[
                { id: "bilingual", label: "EN + हिं" },
                { id: "en", label: "EN" },
                { id: "hi", label: "हिं" },
              ].map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLabelLang(l.id)}
                  className={`rounded-full px-2.5 py-1 transition ${
                    labelLang === l.id ? "bg-forest text-white shadow-xs" : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Printable Billing Counter Standee (Acrylic / A4 / A5 Ready) */}
      <div
        style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
        className={`print-sheet mx-auto w-full max-w-[460px] overflow-hidden rounded-[30px] shadow-2xl shadow-forest/15 ${
          isEmerald
            ? "border-[6px] border-forest bg-white"
            : "border-[4px] border-gray-900 bg-white"
        }`}
      >
        {/* Top Branded Header Band */}
        <div
          className={`relative px-6 pb-7 pt-7 text-center ${
            isEmerald
              ? "bg-forest text-white"
              : "border-b-2 border-dashed border-gray-300 bg-gray-50 text-gray-900"
          }`}
        >
          {isEmerald && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-emerald-400/15 blur-2xl"
            />
          )}

          <div className="relative flex flex-col items-center">
            <div
              className={`h-20 w-20 overflow-hidden rounded-2xl p-1 shadow-md ${
                isEmerald ? "bg-white ring-2 ring-emerald-300/40" : "border-2 border-gray-900 bg-white"
              }`}
            >
              <img
                src="/logo.jpg"
                alt={storeName}
                className="h-full w-full rounded-[12px] object-cover"
              />
            </div>

            <div
              className={`mt-3 inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] ${
                isEmerald
                  ? "bg-white/15 text-emerald-100"
                  : "border border-gray-300 bg-white text-gray-700"
              }`}
            >
              <ShieldCheck className="h-3 w-3" /> Licensed Retail Pharmacy
            </div>

            <h2
              className={`mt-2 text-2xl font-extrabold tracking-tight sm:text-[28px] ${
                isEmerald ? "text-white" : "text-gray-900"
              }`}
            >
              {storeName}
            </h2>

            <p
              className={`mt-0.5 text-xs font-medium ${
                isEmerald ? "text-emerald-100/90" : "text-gray-600"
              }`}
            >
              Prop. {proprietor}
              {settings?.phone ? ` · ${settings.phone}` : ""}
            </p>
          </div>
        </div>

        {/* Standee Body */}
        <div className="space-y-5 px-6 pb-6 pt-5 text-center">
          {/* Purpose Heading */}
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-mint-soft px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-forest">
              <Smartphone className="h-3 w-3" /> {copy.badge}
            </div>
            <h3 className="text-lg font-extrabold tracking-tight text-gray-900">
              {copy.headline}
            </h3>
          </div>

          {/* Corner-Bracketed QR Scanner Frame */}
          <div className="mx-auto w-fit">
            <div className="relative rounded-3xl border border-gray-200 bg-white p-5 shadow-md shadow-forest/10">
              {/* 4 Viewfinder L-Corners */}
              <span
                aria-hidden="true"
                className={`absolute left-2.5 top-2.5 h-6 w-6 rounded-tl-xl border-l-4 border-t-4 ${
                  isEmerald ? "border-forest" : "border-gray-900"
                }`}
              />
              <span
                aria-hidden="true"
                className={`absolute right-2.5 top-2.5 h-6 w-6 rounded-tr-xl border-r-4 border-t-4 ${
                  isEmerald ? "border-forest" : "border-gray-900"
                }`}
              />
              <span
                aria-hidden="true"
                className={`absolute bottom-2.5 left-2.5 h-6 w-6 rounded-bl-xl border-b-4 border-l-4 ${
                  isEmerald ? "border-forest" : "border-gray-900"
                }`}
              />
              <span
                aria-hidden="true"
                className={`absolute bottom-2.5 right-2.5 h-6 w-6 rounded-br-xl border-b-4 border-r-4 ${
                  isEmerald ? "border-forest" : "border-gray-900"
                }`}
              />

              {qrSrc ? (
                <img
                  src={qrSrc}
                  alt="QR code to public compliance page"
                  className="mx-auto h-52 w-52 rounded-lg"
                />
              ) : (
                <div className="flex h-52 w-52 items-center justify-center rounded-lg bg-gray-100 text-xs text-gray-500">
                  Enter website URL
                </div>
              )}
            </div>

            {/* Bold Scan CTA Pill */}
            <div
              className={`-mt-3 relative z-10 mx-auto inline-flex items-center gap-1.5 rounded-full px-5 py-1.5 text-[11px] font-extrabold tracking-wide shadow-sm ${
                isEmerald ? "bg-forest text-white" : "bg-gray-900 text-white"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
              {copy.scanTitle}
            </div>
          </div>

          <p className="mx-auto max-w-xs text-[11px] leading-relaxed text-gray-600">
            {copy.scanSub}
          </p>

          {/* 3 Compact Feature Micro-Chips */}
          <div className="grid grid-cols-3 gap-2 text-[10px] font-semibold text-gray-700">
            {[
              { Icon: FileCheck2, label: "Form 20/21" },
              { Icon: PackageCheck, label: "Weekly Stock" },
              { Icon: Globe, label: "Direct Link" },
            ].map(({ Icon, label }) => (
              <div
                key={label}
                className="flex flex-col items-center gap-1 rounded-xl border border-emerald-100 bg-mint-bubble px-2 py-2 text-forest"
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </div>
            ))}
          </div>

          {/* Printed URL Strip */}
          <div
            className={`break-all rounded-xl px-3.5 py-2 font-mono text-[11px] font-semibold ${
              isEmerald
                ? "bg-forest text-emerald-50"
                : "border border-gray-300 bg-gray-100 text-gray-900"
            }`}
          >
            {targetUrl || "https://your-domain.com/compliance"}
          </div>

          {/* Statutory Licence Details Grid */}
          <div className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-2xl border border-gray-200 bg-gray-50/80 p-3.5 text-left text-[10.5px]">
            <div>
              <span className="block font-bold uppercase tracking-wider text-gray-400">
                DL Form 20
              </span>
              <span className="font-semibold text-gray-900">
                {settings?.drugLicense20 || "Displayed in store"}
              </span>
            </div>
            <div>
              <span className="block font-bold uppercase tracking-wider text-gray-400">
                DL Form 21
              </span>
              <span className="font-semibold text-gray-900">
                {settings?.drugLicense21 || "Displayed in store"}
              </span>
            </div>
            <div className="col-span-2 border-t border-gray-200/80 pt-2">
              <span className="block font-bold uppercase tracking-wider text-gray-400">
                {pharmacist?.name ? "Registered Pharmacist" : "Proprietor / Licence Holder"}
              </span>
              <span className="font-semibold text-gray-900">
                {pharmacist?.name
                  ? `${pharmacist.name}${pharmacist.regNo ? ` (${pharmacist.regNo})` : ""}`
                  : proprietor}
              </span>
            </div>
            {settings?.gstin && (
              <div className="col-span-2 border-t border-gray-200/80 pt-2">
                <span className="block font-bold uppercase tracking-wider text-gray-400">
                  GSTIN
                </span>
                <span className="font-mono font-semibold text-gray-900">{settings.gstin}</span>
              </div>
            )}
          </div>

          {/* Store Address & Timings Line */}
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] text-gray-500">
            {settings?.address && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3 text-forest" /> {settings.address}
              </span>
            )}
            {settings?.timings && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3 text-forest" /> {settings.timings}
              </span>
            )}
            {settings?.phone && (
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3 w-3 text-forest" /> {settings.phone}
              </span>
            )}
          </div>

          {/* High-Visibility PvPI Helpline Strip */}
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-left text-amber-950">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
              <div className="leading-tight">
                <div className="text-[10px] font-bold uppercase tracking-wide">
                  PvPI ADR Helpline
                </div>
                <div className="text-[9.5px] text-amber-800">Report Medicine Side Effects</div>
              </div>
            </div>
            <div className="font-mono text-sm font-extrabold tracking-wide tabular-nums sm:text-base">
              {pvpi}
            </div>
          </div>

          <div className="text-[9px] font-medium tracking-wide text-gray-400">
            UP FSDA Compliance Display · Circular FSDA/OC/2026-27/3208
          </div>
        </div>
      </div>
    </div>
  );
}
