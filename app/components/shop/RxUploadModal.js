"use client";
import Link from "next/link";
import { X } from "lucide-react";
import { useLang } from "../LanguageProvider";

export default function RxUploadModal({ open, customerEmail, busy, msg, onClose, onSubmit }) {
  const { t } = useLang();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold text-gray-900">{t("rxModalTitle")}</h3>
            <p className="mt-0.5 text-xs text-gray-600">{t("rxModalSubtitle")}</p>
          </div>
          <button
            type="button"
            aria-label="Close prescription modal"
            onClick={onClose}
            className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {msg.text && (
          <div
            role="status"
            className={`mt-4 rounded-lg border p-3 text-sm ${
              msg.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-red-200 bg-red-50 text-red-800"
            }`}
          >
            {msg.text}
          </div>
        )}

        {!customerEmail ? (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
            <p>{t("rxLoginPrompt")}</p>
            <Link
              href="/account"
              className="mt-3 inline-flex rounded-lg bg-forest px-4 py-2 text-xs font-semibold text-white hover:bg-forest-light"
            >
              {t("loginBtn")} →
            </Link>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-4 space-y-3">
            <input
              name="name"
              placeholder={t("patientName")}
              required
              maxLength={80}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-forest"
            />
            <input
              name="phone"
              placeholder={t("mobileNumber")}
              required
              pattern="[6-9][0-9]{9}"
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-forest"
            />
            <textarea
              name="notes"
              rows={2}
              maxLength={500}
              placeholder={t("rxNotesPlaceholder")}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-forest"
            />
            <label className="block text-xs font-medium text-gray-800">
              {t("rxFileLabel")}
              <input
                type="file"
                name="rxFile"
                accept=".jpg,.jpeg,.png,.pdf"
                required
                className="mt-1 block w-full text-xs file:mr-2 file:rounded-md file:border-0 file:bg-forest file:px-3 file:py-1.5 file:text-white"
              />
            </label>
            <label className="flex items-start gap-2 text-[11px] text-gray-600">
              <input
                type="checkbox"
                name="consent"
                required
                className="mt-0.5 h-4 w-4 accent-forest"
              />
              <span>
                {t("rxConsentStart")}{" "}
                <Link
                  href="/policies/privacy"
                  target="_blank"
                  className="font-semibold text-forest underline"
                >
                  {t("privacyNotice")}
                </Link>
                {t("rxConsentEnd")}
              </span>
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-forest py-2.5 text-sm font-semibold text-white hover:bg-forest-light disabled:opacity-60"
            >
              {busy ? t("uploading") : t("sendToPharmacist")}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
