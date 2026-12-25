import Link from "next/link";
import { ShieldCheck, Phone } from "lucide-react";
import { PVPI_HELPLINE } from "../../lib/constants";

/**
 * Concave SVG corner fillet used to carve smooth inverted curves where a white
 * brand notch or floating stat cutout meets a rounded deep-emerald card or photo.
 */
export function ConcaveCorner({
  size = 28,
  color = "#ffffff",
  className = "",
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      aria-hidden="true"
      className={`pointer-events-none block shrink-0 ${className}`}
    >
      <path d="M0 0 L28 0 A28 28 0 0 0 0 28 Z" fill={color} />
    </svg>
  );
}

/**
 * Top soft-mint announcement strip displayed above the rounded emerald hero frame.
 */
export function MintAnnouncementBar({ settings, freeAbove }) {
  const threshold = Number(freeAbove ?? settings?.freeDeliveryAbove ?? 499);
  const pvpi = settings?.pvpiHelpline || PVPI_HELPLINE;

  return (
    <div className="mx-auto w-full max-w-[1680px] px-2.5 pt-2 sm:px-4 lg:px-5 noprint">
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-full bg-mint-soft px-4 py-1.5 text-center text-[11px] font-medium text-forest sm:text-xs">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          Licensed Retail Pharmacy · DL{" "}
          <strong className="font-semibold">{settings?.drugLicense20 || "Form 20/21"}</strong>
        </span>
        <span className="hidden text-forest/30 sm:inline">•</span>
        <span>
          {threshold > 0
            ? `Free local delivery over ₹${threshold}`
            : "Same-day local delivery available"}
        </span>
        <span className="hidden text-forest/30 md:inline">•</span>
        <span className="hidden items-center gap-1 md:inline-flex">
          <Phone className="h-3 w-3" />
          {settings?.phone}
          <span className="text-forest/35">|</span>
          <Link href="/compliance" className="underline underline-offset-2 hover:text-forest-dark">
            ADR Helpline: {pvpi}
          </Link>
        </span>
      </div>
    </div>
  );
}

/**
 * Signature white-framed deep emerald rounded container (`rounded-[28px]`) that
 * seamlessly fuses SiteHeader (embedded mode) with each page's hero content.
 */
export function NotchHeroContainer({ settings, freeAbove, children, className = "" }) {
  return (
    <div className="bg-white">
      <MintAnnouncementBar settings={settings} freeAbove={freeAbove} />
      <div className="mx-auto w-full max-w-[1680px] px-2.5 pb-4 pt-2 sm:px-4 lg:px-5">
        <div
          className={`relative rounded-[24px] bg-forest text-white shadow-sm sm:rounded-[30px] ${className}`}
        >
          {/* Subtle organic emerald highlight sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-[24px] sm:rounded-[30px]"
          >
            <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-emerald-400/10 blur-3xl" />
            <div className="absolute -bottom-24 left-1/4 h-72 w-72 rounded-full bg-teal-300/10 blur-3xl" />
          </div>
          <div className="relative z-10">{children}</div>
        </div>
      </div>
    </div>
  );
}
