"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Trash2,
  Upload,
  Save,
  User,
  SlidersHorizontal,
  Landmark,
  UtensilsCrossed,
  ShieldCheck,
  HeadphonesIcon,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { DEFAULT_SETTINGS } from "../../../lib/constants";

const TABS = [
  { id: "personal", label: "Personal & Store", Icon: User },
  { id: "operations", label: "Operations & Delivery", Icon: SlidersHorizontal },
  { id: "gst", label: "GST & Tax", Icon: Landmark },
  { id: "fssai", label: "FSSAI", Icon: UtensilsCrossed },
  { id: "licences", label: "Drug Licences & Pharmacists", Icon: ShieldCheck },
  { id: "grievance", label: "Grievance & PvPI", Icon: HeadphonesIcon },
];

export default function SettingsTab({ settings, post, onToast }) {
  const [tab, setTab] = useState("personal");
  const [s, setS] = useState({ ...DEFAULT_SETTINGS, ...(settings || {}) });
  const [uploadingIdx, setUploadingIdx] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setS({ ...DEFAULT_SETTINGS, ...(settings || {}) });
  }, [settings]);

  const setField = (k, v) => setS((prev) => ({ ...prev, [k]: v }));

  function updatePharmacist(idx, key, val) {
    setS((prev) => {
      const list = [...(prev.pharmacists || [])];
      list[idx] = { ...list[idx], [key]: val };
      return { ...prev, pharmacists: list };
    });
  }

  async function uploadPharmacistPhoto(idx, e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingIdx(idx);
    try {
      const fd = new FormData();
      fd.set("file", file);
      const r = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const j = await r.json();
      if (r.ok && j.url) {
        updatePharmacist(idx, "photoUrl", j.url);
        onToast("success", "Pharmacist photo uploaded!");
      } else {
        onToast("error", j.error || "Upload failed");
      }
    } catch {
      onToast("error", "Upload network error");
    }
    setUploadingIdx(null);
  }

  async function saveSection(e) {
    e.preventDefault();
    setSaving(true);
    const label = TABS.find((t) => t.id === tab)?.label || "Settings";
    await post("settings", { ...s, section: tab }, `${label} saved cleanly!`);
    setSaving(false);
  }

  const gstinClean = String(s.gstin || "").trim().toUpperCase();
  const gstValidFormat = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstinClean);
  const gstStateCode = /^\d{2}/.test(gstinClean) ? gstinClean.slice(0, 2) : "—";
  const hasFssai = Boolean(String(s.fssaiNo || "").trim());

  return (
    <div className="space-y-5 text-xs">
      {/* Section Tabs */}
      <div className="flex gap-1.5 overflow-x-auto rounded-xl border border-gray-200 bg-white p-1.5">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              tab === id
                ? "bg-forest text-white"
                : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <form onSubmit={saveSection} className="space-y-5">
        {/* 1. Personal & Store Info */}
        {tab === "personal" && (
          <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-6">
            <div>
              <h3 className="text-base font-bold text-gray-900">Personal &amp; Store Identity</h3>
              <p className="text-[11px] text-gray-500">Stored in structured DB section: <code className="font-mono text-forest">settings.personal</code></p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="space-y-1 font-semibold text-gray-800">
                Store Display Name *
                <input required value={s.storeName || ""} onChange={(e) => setField("storeName", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
              </label>
              <label className="space-y-1 font-semibold text-gray-800">
                Legal Entity Name (E-Commerce Rules)
                <input value={s.legalName || ""} onChange={(e) => setField("legalName", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
              </label>
              <label className="space-y-1 font-semibold text-gray-800">
                Tagline
                <input value={s.tagline || ""} onChange={(e) => setField("tagline", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
              </label>
              <label className="space-y-1 font-semibold text-gray-800">
                Owner / Licence Holder Name
                <input value={s.licenceHolderName || ""} onChange={(e) => setField("licenceHolderName", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
              </label>
              <label className="space-y-1 font-semibold text-gray-800 sm:col-span-2">
                Owner Official Address
                <input value={s.licenceHolderAddress || ""} onChange={(e) => setField("licenceHolderAddress", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
              </label>
              <label className="space-y-1 font-semibold text-gray-800">
                Contact Phone Number
                <input value={s.phone || ""} onChange={(e) => setField("phone", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
              </label>
              <label className="space-y-1 font-semibold text-gray-800">
                WhatsApp Number (digits only)
                <input value={s.whatsapp || ""} onChange={(e) => setField("whatsapp", e.target.value.replace(/\D/g, ""))} placeholder="919876543210" className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
              </label>
              <label className="space-y-1 font-semibold text-gray-800">
                Support Email
                <input type="email" value={s.email || ""} onChange={(e) => setField("email", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
              </label>
              <label className="space-y-1 font-semibold text-gray-800 sm:col-span-2">
                Licensed Premises Address
                <input value={s.address || ""} onChange={(e) => setField("address", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
              </label>
              <label className="space-y-1 font-semibold text-gray-800">
                City, State &amp; Pincode
                <input value={s.cityStatePin || ""} onChange={(e) => setField("cityStatePin", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
              </label>
              <label className="space-y-1 font-semibold text-gray-800">
                Store Timings
                <input value={s.timings || ""} onChange={(e) => setField("timings", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
              </label>
              <label className="space-y-1 font-semibold text-gray-800 sm:col-span-2">
                Public Website URL (For QR Standee)
                <input placeholder="https://muniyamedical.in" value={s.publicSiteUrl || ""} onChange={(e) => setField("publicSiteUrl", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
              </label>
            </div>
          </section>
        )}

        {/* 2. Operations & Delivery */}
        {tab === "operations" && (
          <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-6">
            <div>
              <h3 className="text-base font-bold text-gray-900">Store Operations &amp; Delivery Rules</h3>
              <p className="text-[11px] text-gray-500">Stored in structured DB section: <code className="font-mono text-forest">settings.operations</code></p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="space-y-1 font-semibold text-gray-800">
                Delivery Fee (₹)
                <input type="number" min="0" value={s.deliveryFee ?? 30} onChange={(e) => setField("deliveryFee", Number(e.target.value))} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal tabular-nums" />
              </label>
              <label className="space-y-1 font-semibold text-gray-800">
                Free Delivery Above (₹)
                <input type="number" min="0" value={s.freeDeliveryAbove ?? 499} onChange={(e) => setField("freeDeliveryAbove", Number(e.target.value))} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal tabular-nums" />
              </label>
              <label className="space-y-1 font-semibold text-gray-800">
                Minimum Order Value (₹)
                <input type="number" min="0" value={s.minOrderValue ?? 0} onChange={(e) => setField("minOrderValue", Number(e.target.value))} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal tabular-nums" />
              </label>
              <label className="space-y-1 font-semibold text-gray-800 sm:col-span-2 lg:col-span-3">
                Top Announcement Banner Text
                <input value={s.announcement || ""} onChange={(e) => setField("announcement", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
              </label>
            </div>

            <div className="flex flex-wrap gap-6 border-t border-gray-100 pt-4">
              <label className="inline-flex items-center gap-2 font-semibold text-gray-800">
                <input type="checkbox" checked={Boolean(s.announcementOn)} onChange={(e) => setField("announcementOn", e.target.checked)} className="h-4 w-4 accent-forest" />
                Show Announcement Bar
              </label>
              <label className="inline-flex items-center gap-2 font-semibold text-gray-800">
                <input type="checkbox" checked={s.acceptingOrders !== false} onChange={(e) => setField("acceptingOrders", e.target.checked)} className="h-4 w-4 accent-forest" />
                Accepting Online Orders
              </label>
              <label className="inline-flex items-center gap-2 font-semibold text-gray-800">
                <input type="checkbox" checked={Boolean(s.isHospitalPharmacy)} onChange={(e) => setField("isHospitalPharmacy", e.target.checked)} className="h-4 w-4 accent-forest" />
                Hospital Pharmacy Mode (Show PTR &amp; PTC on /compliance)
              </label>
            </div>
          </section>
        )}

        {/* 3. GST & Tax Details */}
        {tab === "gst" && (
          <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-gray-900">GST &amp; Tax Registration</h3>
                <p className="text-[11px] text-gray-500">Stored separately in DB section: <code className="font-mono text-forest">settings.gst</code></p>
              </div>
              <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold ${gstValidFormat ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                {gstValidFormat ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
                {gstValidFormat ? `Valid Format · State Code ${gstStateCode}` : "Update valid 15-char GSTIN"}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="space-y-1 font-semibold text-gray-800">
                GSTIN (15 Characters)
                <input
                  maxLength={15}
                  value={s.gstin || ""}
                  onChange={(e) => setField("gstin", e.target.value.toUpperCase())}
                  placeholder="09ABCDE1234F1Z5"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 font-mono text-sm font-normal uppercase"
                />
              </label>
              <label className="space-y-1 font-semibold text-gray-800">
                PAN Number (Optional)
                <input
                  maxLength={10}
                  value={s.pan || ""}
                  onChange={(e) => setField("pan", e.target.value.toUpperCase())}
                  placeholder="ABCDE1234F"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 font-mono text-sm font-normal uppercase"
                />
              </label>
              <label className="space-y-1 font-semibold text-gray-800">
                CIN / Firm Reg. No. (Optional)
                <input
                  maxLength={30}
                  value={s.cin || ""}
                  onChange={(e) => setField("cin", e.target.value.toUpperCase())}
                  placeholder="U52310UP2026PTC000000"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 font-mono text-sm font-normal uppercase"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/60 p-3.5 text-[11px] text-emerald-950">
              <span>Used automatically in Tax Invoices, 80mm Thermal Slips, and GSTR-1 JSON / CA Excel exports.</span>
              <Link href="/admin/gst" className="font-bold text-forest hover:underline">Open GST &amp; CA Reports →</Link>
            </div>
          </section>
        )}

        {/* 4. FSSAI Details */}
        {tab === "fssai" && (
          <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-gray-900">FSSAI Food / Nutraceutical Licence</h3>
                <p className="text-[11px] text-gray-500">Stored separately in DB section: <code className="font-mono text-forest">settings.fssai</code></p>
              </div>
              <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold ${hasFssai ? "bg-emerald-50 text-emerald-800" : "bg-gray-100 text-gray-600"}`}>
                {hasFssai ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
                {hasFssai ? "Configured" : "Not Added (Optional)"}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1 font-semibold text-gray-800">
                FSSAI Registration / Licence Number (14 digits)
                <input
                  maxLength={40}
                  value={s.fssaiNo || ""}
                  onChange={(e) => setField("fssaiNo", e.target.value)}
                  placeholder="e.g. 22726001000123"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 font-mono text-sm font-normal"
                />
              </label>
              <label className="space-y-1 font-semibold text-gray-800">
                FSSAI Validity / Renewal Date
                <input
                  maxLength={40}
                  value={s.fssaiValid || ""}
                  onChange={(e) => setField("fssaiValid", e.target.value)}
                  placeholder="e.g. 31-Dec-2029"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                />
              </label>
            </div>

            <p className="rounded-lg bg-gray-50 p-3 text-[11px] text-gray-600">
              Required only if your pharmacy sells nutraceuticals, protein powders, infant food, or health supplements regulated under FSSAI. Displayed automatically on <strong>/compliance</strong> when entered.
            </p>
          </section>
        )}

        {/* 5. Drug Licences & Registered Pharmacists */}
        {tab === "licences" && (
          <div className="space-y-5">
            <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-6">
              <div>
                <h3 className="text-base font-bold text-gray-900">Retail &amp; Wholesale Drug Licences (UP FSDA 2026)</h3>
                <p className="text-[11px] text-gray-500">Stored separately in DB section: <code className="font-mono text-forest">settings.licences</code></p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <label className="space-y-1 font-semibold text-gray-800">
                  Form 20 Licence No. (Retail General)
                  <input value={s.drugLicense20 || ""} onChange={(e) => setField("drugLicense20", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
                </label>
                <label className="space-y-1 font-semibold text-gray-800">
                  Form 20 Validity / Renewal Date
                  <input value={s.drugLicense20Valid || ""} onChange={(e) => setField("drugLicense20Valid", e.target.value)} placeholder="e.g. 31-Dec-2029" className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
                </label>
                <label className="space-y-1 font-semibold text-gray-800">
                  Form 20B/21B Wholesale (Optional)
                  <input value={s.drugLicenseWholesale || ""} onChange={(e) => setField("drugLicenseWholesale", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
                </label>
                <label className="space-y-1 font-semibold text-gray-800">
                  Form 21 Licence No. (Retail Sch. C/C1)
                  <input value={s.drugLicense21 || ""} onChange={(e) => setField("drugLicense21", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
                </label>
                <label className="space-y-1 font-semibold text-gray-800">
                  Form 21 Validity / Renewal Date
                  <input value={s.drugLicense21Valid || ""} onChange={(e) => setField("drugLicense21Valid", e.target.value)} placeholder="e.g. 31-Dec-2029" className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
                </label>
                <label className="space-y-1 font-semibold text-gray-800">
                  Wholesale Validity (Optional)
                  <input value={s.drugLicenseWholesaleValid || ""} onChange={(e) => setField("drugLicenseWholesaleValid", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
                </label>
              </div>
            </section>

            <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-gray-900">Registered Pharmacist Duty Roster</h3>
                  <p className="text-[11px] text-gray-500">Shown publicly on <strong>/compliance</strong> with registration number, duty hours, and photo.</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setField("pharmacists", [
                      ...(s.pharmacists || []),
                      { name: "", qualification: "D.Pharm", regNo: "", dutyHours: "9 AM – 9 PM", status: "On Duty", photoUrl: "" },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-forest px-3 py-1.5 text-xs font-semibold text-forest hover:bg-emerald-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Pharmacist
                </button>
              </div>

              <div className="space-y-3">
                {(s.pharmacists || []).map((ph, idx) => (
                  <div key={idx} className="grid gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4 sm:grid-cols-2 lg:grid-cols-3">
                    <input placeholder="Full Name *" value={ph.name || ""} onChange={(e) => updatePharmacist(idx, "name", e.target.value)} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm" />
                    <input placeholder="Qualification (D.Pharm / B.Pharm)" value={ph.qualification || ""} onChange={(e) => updatePharmacist(idx, "qualification", e.target.value)} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm" />
                    <input placeholder="State Council / UPPC Reg. No." value={ph.regNo || ""} onChange={(e) => updatePharmacist(idx, "regNo", e.target.value)} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm" />
                    <input placeholder="Duty Hours (e.g. 9:00 AM – 9:00 PM)" value={ph.dutyHours || ""} onChange={(e) => updatePharmacist(idx, "dutyHours", e.target.value)} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm" />
                    <select value={ph.status || "On Duty"} onChange={(e) => updatePharmacist(idx, "status", e.target.value)} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm">
                      <option value="On Duty">On Duty</option>
                      <option value="Off Duty">Off Duty</option>
                      <option value="On Leave">On Leave</option>
                    </select>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-forest bg-white px-3 py-2 text-xs font-semibold text-forest hover:bg-emerald-50">
                        <Upload className="h-3.5 w-3.5" />
                        {uploadingIdx === idx ? "Uploading..." : ph.photoUrl ? "Change Photo" : "Upload Photo"}
                        <input type="file" accept=".jpg,.jpeg,.png,.webp" className="hidden" onChange={(e) => uploadPharmacistPhoto(idx, e)} />
                      </label>
                      <button
                        type="button"
                        onClick={() => setField("pharmacists", (s.pharmacists || []).filter((_, i) => i !== idx))}
                        className="rounded-lg border border-red-200 bg-white p-2 text-red-700 hover:bg-red-50"
                        title="Remove pharmacist"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    {ph.photoUrl && (
                      <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-3">
                        <img src={ph.photoUrl} alt={ph.name} className="h-12 w-12 rounded-lg border border-gray-200 object-cover" />
                        <span className="truncate text-[11px] text-gray-500">{ph.photoUrl}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* 6. Grievance Officer & PvPI */}
        {tab === "grievance" && (
          <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-6">
            <div>
              <h3 className="text-base font-bold text-gray-900">Grievance Officer, DPO &amp; PvPI Helpline</h3>
              <p className="text-[11px] text-gray-500">Stored separately in DB section: <code className="font-mono text-forest">settings.grievance</code> (E-Commerce Rules 2020 &amp; DPDP Act 2023)</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="space-y-1 font-semibold text-gray-800">
                Officer Name
                <input value={s.grievanceName || ""} onChange={(e) => setField("grievanceName", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
              </label>
              <label className="space-y-1 font-semibold text-gray-800">
                Designation
                <input value={s.grievanceDesignation || ""} onChange={(e) => setField("grievanceDesignation", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
              </label>
              <label className="space-y-1 font-semibold text-gray-800">
                Email
                <input type="email" value={s.grievanceEmail || ""} onChange={(e) => setField("grievanceEmail", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
              </label>
              <label className="space-y-1 font-semibold text-gray-800">
                Phone
                <input value={s.grievancePhone || ""} onChange={(e) => setField("grievancePhone", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
              </label>
              <label className="space-y-1 font-semibold text-gray-800 sm:col-span-2">
                Address
                <input value={s.grievanceAddress || ""} onChange={(e) => setField("grievanceAddress", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
              </label>
              <label className="space-y-1 font-semibold text-gray-800">
                PvPI ADR Toll-Free Helpline (CDSCO)
                <input value={s.pvpiHelpline || "1800-180-3024"} onChange={(e) => setField("pvpiHelpline", e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
              </label>
            </div>
          </section>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-forest px-6 py-2.5 text-sm font-semibold text-white hover:bg-forest-light disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : `Save ${TABS.find((t) => t.id === tab)?.label}`}
          </button>
        </div>
      </form>
    </div>
  );
}
