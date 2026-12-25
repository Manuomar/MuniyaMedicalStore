"use client";
import Link from "next/link";
import { ShoppingBag, X, Plus, Minus, CheckCircle2, AlertTriangle } from "lucide-react";
import ScheduleBadge from "../ScheduleBadge";
import { formatINR } from "../../../lib/validate";
import { useLang } from "../LanguageProvider";

export default function CartDrawer({
  open,
  cart,
  cartItems,
  cartCount,
  subtotal,
  deliveryFee,
  total,
  freeAbove,
  remainingForFree,
  needsRx,
  needsH1,
  accepting,
  customerEmail,
  busy,
  msg,
  onClose,
  onSetQty,
  onSubmitOrder,
}) {
  const { t } = useLang();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-200 bg-forest px-5 py-4 text-white">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5" />
            <h2 className="text-lg font-bold">
              {t("yourCart")} ({cartCount})
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close cart"
            onClick={onClose}
            className="rounded-lg p-1 hover:bg-forest-light"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto bg-white p-5">
          {msg.text && (
            <div
              role="status"
              className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${
                msg.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-red-200 bg-red-50 text-red-800"
              }`}
            >
              {msg.type === "success" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <div>
                <p>{msg.text}</p>
                {msg.type === "success" && (
                  <Link href="/account" className="mt-1 inline-block font-semibold underline">
                    {t("viewOrderReceipt")}
                  </Link>
                )}
              </div>
            </div>
          )}

          {cartItems.length === 0 ? (
            <div className="py-12 text-center text-gray-500">
              <ShoppingBag className="mx-auto h-10 w-10 text-gray-300" />
              <p className="mt-3 font-medium">{t("emptyCart")}</p>
            </div>
          ) : (
            <>
              {freeAbove > 0 && (
                <div className="rounded-lg bg-gold-soft px-3.5 py-2.5 text-xs font-medium text-forest">
                  {remainingForFree === 0
                    ? t("freeUnlocked")
                    : `${t("addMoreForFree")} ${formatINR(remainingForFree)}`}
                </div>
              )}

              <div className="space-y-2.5">
                {cartItems.map((p) => (
                  <div
                    key={p._id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-gray-900">{p.name}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-gray-500 tabular-nums">
                        <span>{formatINR(p.price)}</span>
                        <ScheduleBadge schedule={p.schedule || (p.rx ? "H" : "OTC")} />
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 rounded-md border border-gray-200 bg-gray-50 p-1">
                      <button
                        type="button"
                        onClick={() => onSetQty(p._id, cart[p._id] - 1, p.stock)}
                        className="rounded p-1 hover:bg-white"
                        aria-label="Remove one"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center text-xs font-bold tabular-nums">{cart[p._id]}</span>
                      <button
                        type="button"
                        onClick={() => onSetQty(p._id, cart[p._id] + 1, p.stock)}
                        className="rounded p-1 hover:bg-white"
                        aria-label="Add one"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 rounded-lg border border-gray-200 bg-gray-50 p-3.5 text-sm">
                <div className="flex justify-between text-gray-600 tabular-nums">
                  <span>{t("subtotalLabel")}</span>
                  <span>{formatINR(subtotal)}</span>
                </div>
                <div className="flex justify-between text-gray-600 tabular-nums">
                  <span>{t("deliveryLabel")}</span>
                  <span>{deliveryFee === 0 ? t("free") : formatINR(deliveryFee)}</span>
                </div>
                <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-bold text-gray-900 tabular-nums">
                  <span>{t("totalPayable")}</span>
                  <span>{formatINR(total)}</span>
                </div>
              </div>

              {!customerEmail ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                  <div className="font-semibold">{t("checkoutLoginTitle")}</div>
                  <p className="mt-1 text-xs leading-relaxed">{t("checkoutLoginDesc")}</p>
                  <Link
                    href="/account"
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-forest px-4 py-2 text-xs font-semibold text-white hover:bg-forest-light"
                  >
                    {t("loginBtn")} →
                  </Link>
                </div>
              ) : (
                <form
                  onSubmit={onSubmitOrder}
                  className="space-y-3 rounded-lg border border-gray-200 bg-white p-4"
                >
                  <div className="text-xs text-gray-500">
                    {t("orderingAs")} <strong className="text-gray-900">{customerEmail}</strong>
                  </div>

                  <input
                    name="name"
                    placeholder={t("receiverName")}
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
                    name="address"
                    placeholder={t("fullAddress")}
                    required
                    rows={2}
                    maxLength={320}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-forest"
                  />

                  {needsRx && (
                    <div className="space-y-2.5 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs">
                      <div className="flex items-center gap-1.5 font-semibold text-amber-900">
                        <AlertTriangle className="h-4 w-4" />
                        {t("rxRequiredTitle")} ({needsH1 ? "Schedule H1" : "Schedule H"})
                      </div>
                      <input
                        name="prescriberName"
                        placeholder={`${t("doctorName")} ${needsH1 ? "(Required for H1)" : "(Optional)"}`}
                        required={needsH1}
                        maxLength={100}
                        className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm"
                      />
                      <input
                        name="prescriberAddress"
                        placeholder={t("clinicAddress")}
                        maxLength={220}
                        className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm"
                      />
                      <label className="block font-medium text-amber-950">
                        {t("uploadDoctorRx")}
                        <input
                          type="file"
                          name="rxFile"
                          accept=".jpg,.jpeg,.png,.pdf"
                          required
                          className="mt-1 block w-full text-xs file:mr-2 file:rounded-md file:border-0 file:bg-forest file:px-3 file:py-1.5 file:text-white"
                        />
                      </label>
                    </div>
                  )}

                  <label className="flex items-start gap-2 text-[11px] leading-snug text-gray-600">
                    <input
                      type="checkbox"
                      name="consent"
                      required
                      className="mt-0.5 h-4 w-4 accent-forest"
                    />
                    <span>
                      {t("agreePrefix")}{" "}
                      <Link href="/policies/privacy" target="_blank" className="font-semibold text-forest underline">
                        {t("privacyNotice")}
                      </Link>{" "}
                      {t("andText")}{" "}
                      <Link href="/policies/returns" target="_blank" className="font-semibold text-forest underline">
                        {t("returnPolicy")}
                      </Link>{" "}
                      {t("agreeSuffix")}
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={busy || !accepting}
                    className="w-full rounded-lg bg-forest py-3 text-sm font-semibold text-white transition hover:bg-forest-light disabled:opacity-60 tabular-nums"
                  >
                    {busy ? t("placingOrder") : `${t("placeOrder")} · ${formatINR(total)}`}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
