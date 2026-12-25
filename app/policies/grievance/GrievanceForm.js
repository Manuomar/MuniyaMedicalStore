"use client";
import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, AlertTriangle } from "lucide-react";
import { GRIEVANCE_CATEGORIES } from "../../../lib/constants";

export default function GrievanceForm() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const raw = Object.fromEntries(new FormData(form));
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
        setMsg({ type: "success", text: `Ticket ${j.ticketNo}: ${j.message}` });
      } else {
        setMsg({ type: "error", text: j.error || "Could not submit request." });
      }
    } catch {
      setMsg({ type: "error", text: "Network error. Please try again." });
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-sand bg-white p-6 shadow-xs">
      <h2 className="font-serif text-2xl font-bold text-forest">File a Complaint / Privacy Request</h2>

      <div className="grid gap-3 sm:grid-cols-2">
        <input
          name="name"
          placeholder="Your Full Name *"
          required
          maxLength={80}
          className="rounded-xl border border-sand px-3 py-2.5 text-sm"
        />
        <input
          name="email"
          type="email"
          placeholder="Email Address *"
          required
          maxLength={120}
          className="rounded-xl border border-sand px-3 py-2.5 text-sm"
        />
        <input
          name="phone"
          placeholder="10-digit Mobile (Optional)"
          pattern="[6-9][0-9]{9}"
          className="rounded-xl border border-sand px-3 py-2.5 text-sm"
        />
        <input
          name="orderId"
          placeholder="Invoice / Order No (Optional)"
          maxLength={40}
          className="rounded-xl border border-sand px-3 py-2.5 text-sm"
        />
      </div>

      <select
        name="category"
        className="w-full rounded-xl border border-sand bg-white px-3 py-2.5 text-sm"
      >
        {GRIEVANCE_CATEGORIES.map((c) => (
          <option key={c} value={c}>{c}</option>
        ))}
      </select>

      <textarea
        name="message"
        rows={4}
        required
        minLength={10}
        maxLength={1500}
        placeholder="Describe your complaint or data privacy request in detail *"
        className="w-full rounded-xl border border-sand px-3 py-2.5 text-sm"
      />

      <label className="flex items-start gap-2 text-xs text-muted">
        <input type="checkbox" name="consent" required className="mt-0.5 h-4 w-4 accent-forest" />
        <span>
          I consent to processing this grievance/request under the{" "}
          <Link href="/policies/privacy" className="font-semibold text-forest underline">
            DPDP Act 2023 Privacy Notice
          </Link>
          .
        </span>
      </label>

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-xl bg-forest py-3 text-sm font-semibold text-white hover:bg-forest-light disabled:opacity-60 sm:w-auto sm:px-8"
      >
        {busy ? "Submitting..." : "Submit Grievance"}
      </button>

      {msg.text && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${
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
