"use client";
import { useState } from "react";
import Link from "next/link";
import {
  Mail,
  KeyRound,
  Lock,
  User,
  Phone,
  LogOut,
  ShieldCheck,
  Eye,
  EyeOff,
} from "lucide-react";
import { useLang } from "../components/LanguageProvider";

export default function Login({ loggedIn, variant = "default" }) {
  const { t } = useLang();
  const [tab, setTab] = useState("password");
  const [mode, setMode] = useState("login");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [consent, setConsent] = useState(false);

  const [otp, setOtp] = useState("");
  const [sent, setSent] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);

  async function call(step, payload) {
    setBusy(true);
    setMsg({ type: "", text: "" });
    try {
      const r = await fetch("/api/auth/" + step, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMsg({ type: "error", text: j.error || "Something went wrong. Please try again." });
      } else if (step === "send") {
        setSent(true);
        setMsg({ type: "success", text: t("otpSentMsg") });
      } else {
        location.reload();
      }
    } catch {
      setMsg({ type: "error", text: "Network error. Please try again." });
    }
    setBusy(false);
  }

  if (loggedIn) {
    const cls =
      variant === "hero"
        ? "inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur-xs transition hover:border-red-500 hover:bg-red-600 hover:text-white disabled:opacity-60"
        : "inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-900 transition hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-60";
    return (
      <button
        type="button"
        disabled={busy}
        onClick={() => call("logout", {})}
        className={cls}
      >
        <LogOut className="h-4 w-4" /> {t("logOut")}
      </button>
    );
  }

  function handlePasswordSubmit(e) {
    e.preventDefault();
    if (mode === "register") {
      call("register", { name, phone, email, password, consent });
    } else {
      call("password", { email, password });
    }
  }

  function handleOtpSubmit(e) {
    e.preventDefault();
    call(sent ? "verify" : "send", { email, otp });
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-5 rounded-[24px] border border-gray-200/80 bg-white p-6 text-gray-900 shadow-2xl shadow-black/20 sm:p-7">
      <div className="space-y-1 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-gold-soft text-forest">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900">{t("accountTitle")}</h1>
        <p className="text-xs text-gray-500">{t("accountSubtitle")}</p>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-lg bg-gray-100 p-1 text-xs font-semibold">
        <button
          type="button"
          onClick={() => {
            setTab("password");
            setMsg({ type: "", text: "" });
          }}
          className={`rounded-md py-2 transition ${
            tab === "password" ? "bg-forest text-white shadow-xs" : "text-gray-600 hover:text-gray-900"
          }`}
        >
          {t("tabPassword")}
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("otp");
            setMsg({ type: "", text: "" });
          }}
          className={`rounded-md py-2 transition ${
            tab === "otp" ? "bg-forest text-white shadow-xs" : "text-gray-600 hover:text-gray-900"
          }`}
        >
          {t("tabOtp")}
        </button>
      </div>

      {tab === "password" ? (
        <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
          {mode === "register" && (
            <>
              <label className="block space-y-1.5 text-xs font-semibold text-gray-800">
                Full Name *
                <div className="relative mt-1.5">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    required
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Rahul Sharma"
                    className="w-full rounded-lg border border-gray-200 py-2.5 pl-9 pr-3 text-sm font-normal focus:border-forest"
                  />
                </div>
              </label>

              <label className="block space-y-1.5 text-xs font-semibold text-gray-800">
                Mobile Number (Optional)
                <div className="relative mt-1.5">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    pattern="[6-9][0-9]{9}"
                    title="Enter a valid 10-digit Indian mobile number starting with 6–9"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                    placeholder="9876543210"
                    className="w-full rounded-lg border border-gray-200 py-2.5 pl-9 pr-3 text-sm font-normal focus:border-forest"
                  />
                </div>
              </label>
            </>
          )}

          <label className="block space-y-1.5 text-xs font-semibold text-gray-800">
            Email Address *
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-gray-200 py-2.5 pl-9 pr-3 text-sm font-normal focus:border-forest"
              />
            </div>
          </label>

          <label className="block space-y-1.5 text-xs font-semibold text-gray-800">
            Password * {mode === "register" && <span className="font-normal text-gray-500">(min 8 chars)</span>}
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type={showPw ? "text" : "password"}
                required
                minLength={mode === "register" ? 8 : 1}
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-gray-200 py-2.5 pl-9 pr-10 text-sm font-normal focus:border-forest"
              />
              <button
                type="button"
                aria-label={showPw ? "Hide password" : "Show password"}
                onClick={() => setShowPw((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </label>

          {mode === "register" && (
            <label className="flex items-start gap-2 text-[11px] text-gray-600">
              <input
                type="checkbox"
                required
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-forest"
              />
              <span>
                {t("agreePrefix")}{" "}
                <Link href="/policies/privacy" className="font-semibold text-forest underline">
                  {t("privacyNotice")}
                </Link>{" "}
                and consent to creating my account.
              </span>
            </label>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-forest py-3 text-sm font-semibold text-white transition hover:bg-forest-light disabled:opacity-60"
          >
            {busy ? t("pleaseWait") : mode === "register" ? t("createAccount") : t("signIn")}
          </button>

          <p className="text-center text-xs text-gray-500">
            {mode === "login" ? (
              <>
                {t("needAccount")}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setMsg({ type: "", text: "" });
                  }}
                  className="font-semibold text-forest underline"
                >
                  {t("registerLink")}
                </button>
              </>
            ) : (
              <>
                {t("haveAccount")}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setMsg({ type: "", text: "" });
                  }}
                  className="font-semibold text-forest underline"
                >
                  {t("signInLink")}
                </button>
              </>
            )}
          </p>
        </form>
      ) : (
        <form onSubmit={handleOtpSubmit} className="space-y-3.5">
          <label className="block space-y-1 text-xs font-semibold text-gray-800">
            Email Address
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="email"
                placeholder="you@gmail.com"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setSent(false);
                }}
                className="w-full rounded-lg border border-gray-200 py-2.5 pl-9 pr-3 text-sm font-normal focus:border-forest"
              />
            </div>
          </label>

          {sent && (
            <label className="block space-y-1 text-xs font-semibold text-gray-800">
              6-Digit OTP
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="123456"
                  required
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  className="w-full rounded-lg border border-gray-200 py-2.5 pl-9 pr-3 font-mono text-sm tracking-[0.25em] focus:border-forest"
                />
              </div>
            </label>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-forest py-3 text-sm font-semibold text-white transition hover:bg-forest-light disabled:opacity-60"
          >
            {busy ? t("pleaseWait") : sent ? t("verifyLogin") : t("sendOtp")}
          </button>

          {sent && (
            <button
              type="button"
              disabled={busy}
              onClick={() => call("send", { email })}
              className="w-full rounded-lg border border-gray-200 py-2 text-xs font-semibold text-gray-800 hover:bg-gray-50"
            >
              {t("resendOtp")}
            </button>
          )}
        </form>
      )}

      {msg.text && (
        <p
          role="status"
          className={`rounded-lg p-3 text-xs font-medium ${
            msg.type === "success" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"
          }`}
        >
          {msg.text}
        </p>
      )}
    </div>
  );
}
