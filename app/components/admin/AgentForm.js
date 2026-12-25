"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Save, ArrowLeft, AlertTriangle } from "lucide-react";

const BLANK = {
  name: "",
  company: "",
  phone: "",
  email: "",
  gstin: "",
  drugLicenseNo: "",
  address: "",
  notes: "",
  active: true,
};

export default function AgentForm({ agentId }) {
  const router = useRouter();
  const [a, setA] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(Boolean(agentId));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!agentId) return;
    fetch(`/api/admin/agent?id=${agentId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setA({ ...BLANK, ...data });
        else setError("Agent not found.");
      })
      .finally(() => setLoading(false));
  }, [agentId]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/admin/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(a),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setError(j.error || "Could not save agent.");
      else router.push("/admin/agents");
    } catch {
      setError("Network error. Please try again.");
    }
    setBusy(false);
  }

  if (loading) {
    return <div className="rounded-xl border border-gray-200 bg-white p-8 text-sm text-gray-500">Loading agent...</div>;
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-xl border border-gray-200 bg-white p-6 text-xs">
      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5 font-semibold text-gray-800">
          Agent / Supplier Name *
          <input required maxLength={100} value={a.name} onChange={(e) => setA({ ...a, name: e.target.value })} placeholder="e.g. Suresh Gupta" className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
        </label>
        <label className="space-y-1.5 font-semibold text-gray-800">
          Company / Distributor / Agency
          <input maxLength={120} value={a.company || ""} onChange={(e) => setA({ ...a, company: e.target.value })} placeholder="e.g. Apex Pharma Distributors" className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
        </label>
        <label className="space-y-1.5 font-semibold text-gray-800">
          Phone Number
          <input maxLength={20} value={a.phone || ""} onChange={(e) => setA({ ...a, phone: e.target.value })} placeholder="+91 98765 43210" className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
        </label>
        <label className="space-y-1.5 font-semibold text-gray-800">
          Email Address
          <input type="email" maxLength={120} value={a.email || ""} onChange={(e) => setA({ ...a, email: e.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
        </label>
        <label className="space-y-1.5 font-semibold text-gray-800">
          GSTIN (Optional)
          <input maxLength={20} value={a.gstin || ""} onChange={(e) => setA({ ...a, gstin: e.target.value.toUpperCase() })} className="w-full rounded-lg border border-gray-200 px-3 py-2 font-mono text-sm font-normal" />
        </label>
        <label className="space-y-1.5 font-semibold text-gray-800">
          Wholesale Drug Licence No. (Optional)
          <input maxLength={60} value={a.drugLicenseNo || ""} onChange={(e) => setA({ ...a, drugLicenseNo: e.target.value })} placeholder="Form 20B / 21B" className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
        </label>
        <label className="space-y-1.5 font-semibold text-gray-800 sm:col-span-2">
          Address
          <input maxLength={260} value={a.address || ""} onChange={(e) => setA({ ...a, address: e.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
        </label>
        <label className="space-y-1.5 font-semibold text-gray-800 sm:col-span-2">
          Notes (Payment terms, delivery days, etc.)
          <textarea rows={2} maxLength={400} value={a.notes || ""} onChange={(e) => setA({ ...a, notes: e.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
        </label>
      </div>

      <label className="inline-flex items-center gap-2 font-semibold text-gray-800">
        <input type="checkbox" checked={a.active !== false} onChange={(e) => setA({ ...a, active: e.target.checked })} className="h-4 w-4 accent-forest" />
        Active Supplier
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
        <Link href="/admin/agents" className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">
          <ArrowLeft className="h-4 w-4" /> Back to Agents
        </Link>
        <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-forest px-6 py-2.5 text-sm font-semibold text-white hover:bg-forest-light disabled:opacity-50">
          <Save className="h-4 w-4" /> {busy ? "Saving..." : agentId ? "Update Agent" : "Save Agent"}
        </button>
      </div>
    </form>
  );
}
