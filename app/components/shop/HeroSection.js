"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { FileUp, ArrowRight, CheckCircle2, ShieldCheck, Truck, Clock } from "lucide-react";
import { useLang } from "../LanguageProvider";
import { ConcaveCorner } from "../NotchDecor";

const STORE_SLIDES = [
  {
    src: "/store-front.jpg",
    alt: "Muniya Medical Store storefront at Pailani Bus Stop, Bharuwa Sumerpur",
    label: "Storefront",
  },
  {
    src: "/store-counter.jpg",
    alt: "Muniya Medical Store counter with Prop. Neeraj Gupta",
    label: "Pharmacy Counter",
  },
  {
    src: "/store-shelves.jpg",
    alt: "Organized genuine medicine shelves inside Muniya Medical Store",
    label: "Medicine Shelves",
  },
  {
    src: "/store-wellness.jpg",
    alt: "Wellness and OTC healthcare essentials at Muniya Medical Store",
    label: "Wellness & OTC",
  },
];

export default function HeroSection({ settings, freeAbove, onOpenRxModal }) {
  const { lang, t } = useLang();
  const isHi = lang === "hi";
  const pharmacist = settings?.pharmacists?.[0];
  const city = (settings?.cityStatePin || "Bharuwa Sumerpur").split(",")[0].trim();

  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % STORE_SLIDES.length);
    }, 2800);
    return () => clearInterval(timer);
  }, [paused]);

  const currentSlide = STORE_SLIDES[activeIdx];

  return (
    <section className="px-5 pb-7 pt-5 sm:px-8 sm:pb-9 sm:pt-6 lg:px-12 lg:pb-9 lg:pt-6">
      <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Left Copy Column */}
        <div className="space-y-6 lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-[11px] font-semibold text-emerald-100 backdrop-blur-xs">
            <span className="h-2 w-2 rounded-full bg-emerald-300" aria-hidden="true" />
            <span className={isHi ? "tracking-normal" : "uppercase tracking-[0.12em]"}>
              {city} · {t("heroTag")}
            </span>
          </div>

          <h1
            className={`text-4xl font-semibold text-white sm:text-5xl xl:text-[56px] ${
              isHi ? "leading-[1.32] tracking-normal" : "leading-[1.08] tracking-tight"
            }`}
          >
            {t("heroTitle")}
          </h1>

          <p
            className={`max-w-lg text-sm text-emerald-50/85 sm:text-base ${
              isHi ? "leading-[1.8]" : "leading-relaxed"
            }`}
          >
            {t("heroSubtitle")}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/medicines"
              className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-forest shadow-md transition hover:bg-mint-soft"
            >
              {t("browseMedicines")} <ArrowRight className="h-4 w-4" />
            </Link>
            {typeof onOpenRxModal === "function" ? (
              <button
                type="button"
                onClick={onOpenRxModal}
                className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/20"
              >
                <FileUp className="h-4 w-4" /> {t("uploadRx")}
              </button>
            ) : (
              <Link
                href="/medicines?rx=1"
                className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/20"
              >
                <FileUp className="h-4 w-4" /> {t("uploadRx")}
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-white/15 pt-5 text-xs text-emerald-50/90">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" /> {t("batchVerified")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Truck className="h-4 w-4 shrink-0 text-emerald-300" />
              {freeAbove > 0 ? `${t("freeDeliveryPrefix")} ₹${freeAbove}+` : t("cashOnDelivery")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" />
              <Link href="/compliance" className="underline underline-offset-2 hover:text-white">
                {t("publicLicencePortal")}
              </Link>
            </span>
          </div>
        </div>

        {/* Right Full Square Photo Slideshow (1:1 matches natural 1440×1440 photos — zero crop!) */}
        <div className="lg:col-span-5">
          <div
            className="relative mx-auto w-full max-w-[460px] overflow-hidden rounded-[26px] bg-white/5 shadow-2xl shadow-black/25 ring-1 ring-white/15 lg:ml-auto lg:mr-0"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
          >
            {/* Square Aspect Wrapper — shows full photo without cutting top/bottom */}
            <div className="relative aspect-square w-full bg-forest-dark">
              {STORE_SLIDES.map((slide, idx) => (
                <img
                  key={slide.src}
                  src={slide.src}
                  alt={slide.alt}
                  loading={idx === 0 ? "eager" : "lazy"}
                  decoding="async"
                  fetchPriority={idx === 0 ? "high" : "auto"}
                  className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-700 ease-in-out ${
                    idx === activeIdx ? "opacity-100" : "pointer-events-none opacity-0"
                  }`}
                />
              ))}
            </div>

            {/* Top-left hours badge */}
            <div className="absolute left-3.5 top-3.5 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-forest shadow-sm backdrop-blur-sm">
              <Clock className="h-3 w-3 text-emerald-600" />
              <span>{pharmacist?.dutyHours || settings?.timings || "Open Daily"}</span>
            </div>

            {/* Bottom-left Slide Indicator Dots + Label */}
            <div className="absolute bottom-3.5 left-3.5 z-10 flex items-center gap-2 rounded-full bg-black/55 px-3 py-1.5 text-[10px] font-semibold text-white backdrop-blur-sm">
              <span>{currentSlide.label}</span>
              <span className="h-3 w-px bg-white/30" aria-hidden="true" />
              <div className="flex items-center gap-1">
                {STORE_SLIDES.map((slide, idx) => (
                  <button
                    key={slide.src}
                    type="button"
                    aria-label={`Show ${slide.label}`}
                    onClick={() => setActiveIdx(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === activeIdx ? "w-4 bg-white" : "w-1.5 bg-white/50 hover:bg-white/80"
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Signature Bottom-Right Floating White Notched Card */}
            <div className="relative z-10 sm:absolute sm:bottom-0 sm:right-0">
              <div className="relative rounded-tl-[24px] bg-white px-4 py-3 text-gray-900 shadow-lg sm:w-[196px]">
                <ConcaveCorner
                  size={22}
                  className="absolute bottom-full right-0 hidden h-[22px] w-[22px] rotate-180 sm:block"
                />
                <ConcaveCorner
                  size={22}
                  className="absolute bottom-0 right-full hidden h-[22px] w-[22px] rotate-180 sm:block"
                />

                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-2xl font-bold tracking-tight text-forest sm:text-3xl">
                    100<span className="text-base align-top">%</span>
                  </span>
                  <span className="rounded-full bg-mint-soft px-2 py-0.5 text-[10px] font-bold text-forest">
                    Form 20/21
                  </span>
                </div>

                {/* Clickable thumbnail avatars linked to slideshow */}
                <div className="mt-2 flex -space-x-2">
                  {STORE_SLIDES.map((slide, idx) => (
                    <button
                      key={slide.src}
                      type="button"
                      onClick={() => setActiveIdx(idx)}
                      title={slide.label}
                      className={`relative h-7 w-7 overflow-hidden rounded-full border-2 transition ${
                        idx === activeIdx
                          ? "z-10 scale-110 border-forest shadow-xs"
                          : "border-white opacity-80 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={slide.src}
                        alt={slide.label}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover object-top"
                      />
                    </button>
                  ))}
                </div>

                <p className="mt-2 text-[11px] font-medium leading-snug text-gray-600">
                  <span className="block">Batch-verified medicines</span>
                  <span className="mt-0.5 block text-gray-900">
                    Prop.{" "}
                    <strong className="font-bold">
                      {settings?.licenceHolderName || "Neeraj Gupta"}
                    </strong>
                  </span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
