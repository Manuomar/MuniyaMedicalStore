"use client";
import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, AlertTriangle, Send } from "lucide-react";

export default function ContactForm() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const raw = Object.fromEntries(new FormData(form));
    raw.category = "Other Feedback";
    raw.consent = Boolean(raw.consent);

    setBusy(true);
    setMsg({ type: "", text: "" });
    try {
      const r = await fetch("/api/grievance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(raw),
      });
      const j = await r.json();
      if (r.ok) {
        form.reset();
        setMsg({
          type: "success",
          text: `Thank you! Your message has been received (Ref: ${j.ticketNo}). Our team will contact you shortly.`,
        });
      } else {
        setMsg({ type: "error", text: j.error || "Could not send message." });
      }
    } catch {
      setMsg({ type: "error", text: "Network error. Please try again." });
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-gray-200 bg-white p-6 sm:p-8">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Send a Message</h2>
        <p className="mt-0.5 text-xs text-gray-500">
          Medicine availability, order query, ya general sawal poochhein.
        </p>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        <label className="space-y-1 text-xs font-semibold text-gray-800">
          Full Name *
          <input
            name="name"
            required
            maxLength={80}
            placeholder="Your name"
            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal focus:border-forest"
          />
        </label>
        <label className="space-y-1 text-xs font-semibold text-gray-800">
          Email Address *
          <input
            name="email"
            type="email"
            required
            maxLength={120}
            placeholder="you@example.com"
            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal focus:border-forest"
          />
        </label>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        <label className="space-y-1 text-xs font-semibold text-gray-800">
          Mobile Number (Optional)
          <input
            name="phone"
            pattern="[6-9][0-9]{9}"
            placeholder="10-digit mobile"
            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal focus:border-forest"
          />
        </label>
        <label className="space-y-1 text-xs font-semibold text-gray-800">
          Order / Invoice No (Optional)
          <input
            name="orderId"
            maxLength={40}
            placeholder="e.g. MMS/26-27/0001"
            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal focus:border-forest"
          />
        </label>
      </div>

      <label className="block space-y-1 text-xs font-semibold text-gray-800">
        Message *
        <textarea
          name="message"
          required
          minLength={10}
          maxLength={1500}
          rows={4}
          placeholder="How can we help you?"
          className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal focus:border-forest"
        />
      </label>

      <label className="flex items-start gap-2 text-xs text-gray-600">
        <input type="checkbox" name="consent" required className="mt-0.5 h-4 w-4 accent-forest" />
        <span>
          I agree to the{" "}
          <Link href="/policies/privacy" className="font-semibold text-forest underline">
            Privacy Notice (DPDP Act 2023)
          </Link>{" "}
          for handling my inquiry.
        </span>
      </label>

      <button
        type="submit"
        disabled={busy}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-forest px-6 py-3 text-sm font-semibold text-white transition hover:bg-forest-light disabled:opacity-60 sm:w-auto"
      >
        <Send className="h-4 w-4" />
        {busy ? "Sending..." : "Send Message"}
      </button>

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
          <span>{msg.text}</span>
        </div>
      )}
    </form>
  );
}
