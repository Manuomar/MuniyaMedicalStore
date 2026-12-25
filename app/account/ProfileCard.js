"use client";
import { useState } from "react";
import {
  Lock,
  Save,
  CheckCircle2,
  AlertTriangle,
  UserCog,
  Mail,
  Phone,
  MapPin,
  User,
} from "lucide-react";
import { useCustomer } from "../components/CustomerProvider";

export default function ProfileCard({ initialProfile }) {
  const { refreshUser } = useCustomer();
  const [name, setName] = useState(initialProfile?.name || "");
  const [address, setAddress] = useState(initialProfile?.address || "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setMsg({ type: "", text: "" });
    try {
      const r = await fetch("/api/account/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, address }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        setName(j.profile?.name ?? name);
        setAddress(j.profile?.address ?? address);
        setMsg({ type: "success", text: "Profile updated successfully." });
        refreshUser();
      } else {
        setMsg({ type: "error", text: j.error || "Could not update profile." });
      }
    } catch {
      setMsg({ type: "error", text: "Network error. Please try again." });
    }
    setBusy(false);
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
      <div className="flex items-center gap-3 border-b border-gray-100 bg-gradient-to-r from-mint-soft/80 to-white px-5 py-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest text-white shadow-xs">
          <UserCog className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-gray-900">Personal Details</h2>
          <p className="text-xs text-gray-500">
            Update name &amp; delivery address. Email &amp; mobile stay locked.
          </p>
        </div>
      </div>

      {/* Locked Account Identifiers */}
      <div className="grid gap-2.5 border-b border-gray-100 bg-gray-50/70 px-5 py-4">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-gray-200/80 bg-white px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Mail className="h-4 w-4 shrink-0 text-gray-400" />
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                Email Address
              </div>
              <div className="truncate text-xs font-semibold text-gray-800">
                {initialProfile?.email || ""}
              </div>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-500">
            <Lock className="h-2.5 w-2.5" /> Locked
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-gray-200/80 bg-white px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Phone className="h-4 w-4 shrink-0 text-gray-400" />
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                Mobile Number
              </div>
              <div className="truncate text-xs font-semibold text-gray-800 tabular-nums">
                {initialProfile?.phone || "Not added"}
              </div>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-500">
            <Lock className="h-2.5 w-2.5" /> Locked
          </span>
        </div>
      </div>

      {/* Editable Form */}
      <form onSubmit={save} className="space-y-4 p-5">
        <label className="block space-y-1.5 text-xs font-semibold text-gray-800">
          <span className="inline-flex items-center gap-1.5">
            <User className="h-3.5 w-3.5 text-forest" /> Full Name *
          </span>
          <input
            required
            minLength={2}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter your full name"
            className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-normal text-gray-900 transition focus:border-forest"
          />
        </label>

        <label className="block space-y-1.5 text-xs font-semibold text-gray-800">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-forest" /> Default Delivery Address
          </span>
          <textarea
            rows={3}
            maxLength={320}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="House No., Street, Landmark, City, State, Pincode"
            className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-normal text-gray-900 transition focus:border-forest"
          />
        </label>

        {msg.text && (
          <p
            role="status"
            className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium ${
              msg.type === "success"
                ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {msg.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{msg.text}</span>
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-forest-light disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {busy ? "Saving Changes..." : "Save Profile"}
        </button>
      </form>
    </section>
  );
}
