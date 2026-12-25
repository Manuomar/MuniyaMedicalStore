"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Pencil,
  EyeOff,
  Eye,
  FileSpreadsheet,
  Phone,
  Mail,
  MapPin,
  AlertTriangle,
} from "lucide-react";
import AdminShell from "../../../components/admin/AdminShell";
import ScheduleBadge from "../../../components/ScheduleBadge";
import { formatDateIN, formatINR } from "../../../../lib/validate";

export default function AgentDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [agent, setAgent] = useState(null);
  const [bills, setBills] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, pbRes, pRes] = await Promise.all([
        fetch(`/api/admin/agent?id=${id}`),
        fetch("/api/admin/purchases"),
        fetch("/api/admin/products"),
      ]);
      if (aRes.status === 401) return (location.href = "/admin/login");
      const [aData, pbData, pData] = await Promise.all([aRes.json(), pbRes.json(), pRes.json()]);
      if (!aRes.ok) setError(aData.error || "Agent not found.");
      else setAgent(aData);
      if (Array.isArray(pbData)) setBills(pbData.filter((b) => String(b.agentId) === String(id)));
      if (Array.isArray(pData)) setProducts(pData.filter((p) => String(p.agentId) === String(id)));
    } catch {
      setError("Network error while loading agent details.");
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => {
    const purchased = bills.reduce((s, b) => s + Number(b.total || 0), 0);
    const paid = bills.reduce((s, b) => s + Number(b.paidAmount || 0), 0);
    const pending = Math.max(0, purchased - paid);
    return { purchased, paid, pending, billCount: bills.length, prodCount: products.length };
  }, [bills, products]);

  /* Hard delete disabled for audit integrity — use Hide / Show instead
  async function handleDelete() {
    if (!agent || !confirm(`Delete agent "${agent.name}"? Linked bills/products will remain safely.`)) return;
    const r = await fetch("/api/admin/agents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ _id: agent._id, remove: true }),
    });
    if (r.ok) router.push("/admin/agents");
    else {
      const j = await r.json().catch(() => ({}));
      setError(j.error || "Could not delete agent.");
    }
  }
  */

  async function toggleActive() {
    if (!agent) return;
    const nextActive = agent.active === false;
    const r = await fetch("/api/admin/agents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...agent, active: nextActive }),
    });
    if (r.ok) await load();
    else {
      const j = await r.json().catch(() => ({}));
      setError(j.error || "Could not update supplier visibility.");
    }
  }

  if (loading) {
    return (
      <AdminShell title="Supplier / Agent Details">
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-sm text-gray-500">Loading agent...</div>
      </AdminShell>
    );
  }

  if (!agent) {
    return (
      <AdminShell title="Agent Not Found">
        <div className="space-y-3">
          {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
          <Link href="/admin/agents" className="text-sm font-semibold text-forest underline">← Back to Agents</Link>
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title={agent.name}
      subtitle={agent.company || "Medicine Supplier / Distributor"}
      actions={
        <>
          <Link href="/admin/agents" className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50">
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </Link>
          <Link href={`/admin/purchases/new?agentId=${agent._id}`} className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-3.5 py-2 text-xs font-semibold text-white hover:bg-forest-light">
            <FileSpreadsheet className="h-3.5 w-3.5" /> New Purchase Bill
          </Link>
          <Link href={`/admin/agents/${agent._id}/edit`} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-50">
            <Pencil className="h-3.5 w-3.5" /> Edit
          </Link>
          <button
            type="button"
            onClick={toggleActive}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
              agent.active !== false
                ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
            }`}
          >
            {agent.active !== false ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {agent.active !== false ? "Hide" : "Show"}
          </button>
          {/* Hard delete commented out — use Hide/Show to preserve bill history
          <button type="button" onClick={handleDelete}>Delete</button>
          */}
        </>
      }
    >
      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {/* KPI Summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="text-xs font-medium text-gray-500">Total Purchased</div>
          <div className="mt-1 text-2xl font-bold text-gray-900 tabular-nums">{formatINR(stats.purchased)}</div>
          <div className="mt-1 text-[11px] text-gray-500">{stats.billCount} purchase bill{stats.billCount !== 1 ? "s" : ""}</div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="text-xs font-medium text-emerald-800">Total Paid</div>
          <div className="mt-1 text-2xl font-bold text-emerald-950 tabular-nums">{formatINR(stats.paid)}</div>
        </div>
        <div className={`rounded-xl border p-4 ${stats.pending > 0 ? "border-amber-200 bg-amber-50/50" : "border-gray-200 bg-white"}`}>
          <div className="text-xs font-medium text-gray-700">Pending Payable</div>
          <div className="mt-1 text-2xl font-bold text-gray-900 tabular-nums">{formatINR(stats.pending)}</div>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="text-xs font-medium text-gray-500">Linked Medicines</div>
          <div className="mt-1 text-2xl font-bold text-gray-900 tabular-nums">{stats.prodCount}</div>
        </div>
      </div>

      {/* Contact & License Info */}
      <section className="rounded-xl border border-gray-200 bg-white p-5 text-xs">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-gray-900">Contact &amp; Licence Details</h2>
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${agent.active !== false ? "bg-emerald-50 text-emerald-800" : "bg-gray-100 text-gray-600"}`}>
            {agent.active !== false ? "Active" : "Hidden"}
          </span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex items-start gap-2">
            <Phone className="mt-0.5 h-4 w-4 text-gray-400" />
            <div><div className="text-gray-500">Phone</div><div className="font-semibold text-gray-900">{agent.phone || "—"}</div></div>
          </div>
          <div className="flex items-start gap-2">
            <Mail className="mt-0.5 h-4 w-4 text-gray-400" />
            <div><div className="text-gray-500">Email</div><div className="font-semibold text-gray-900">{agent.email || "—"}</div></div>
          </div>
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 text-gray-400" />
            <div><div className="text-gray-500">Address</div><div className="font-semibold text-gray-900">{agent.address || "—"}</div></div>
          </div>
          <div><div className="text-gray-500">GSTIN</div><div className="font-mono font-semibold text-gray-900">{agent.gstin || "—"}</div></div>
          <div><div className="text-gray-500">Wholesale Drug Licence</div><div className="font-mono font-semibold text-gray-900">{agent.drugLicenseNo || "—"}</div></div>
          <div><div className="text-gray-500">Notes</div><div className="text-gray-800">{agent.notes || "—"}</div></div>
        </div>
      </section>

      {/* Purchase Bills Table */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-gray-900">Purchase Bills ({bills.length})</h2>
          <Link href={`/admin/purchases/new?agentId=${agent._id}`} className="text-xs font-semibold text-forest hover:underline">
            + Add Bill →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100 text-left text-xs tabular-nums">
            <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
              <tr>
                <th className="px-4 py-2.5">Bill No</th>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Items</th>
                <th className="px-4 py-2.5">Payment</th>
                <th className="px-4 py-2.5 text-right">Paid</th>
                <th className="px-4 py-2.5 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {!bills.length ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-500">No purchase bills recorded for this supplier yet.</td></tr>
              ) : (
                bills.map((b) => (
                  <tr key={b._id} className="hover:bg-gray-50">
                    <td className="px-4 py-2.5 font-mono font-bold">
                      <Link href={`/admin/purchases/${b._id}`} className="text-forest hover:underline">{b.billNo}</Link>
                    </td>
                    <td className="px-4 py-2.5 text-gray-500">{formatDateIN(b.billDate)}</td>
                    <td className="px-4 py-2.5 text-gray-700">{(b.items || []).length} row(s)</td>
                    <td className="px-4 py-2.5">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${b.paymentStatus === "Paid" ? "bg-emerald-50 text-emerald-800" : b.paymentStatus === "Partial" ? "bg-sky-50 text-sky-800" : "bg-amber-50 text-amber-800"}`}>
                        {b.paymentStatus}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right text-gray-600">{formatINR(b.paidAmount || 0)}</td>
                    <td className="px-4 py-2.5 text-right font-bold text-gray-900">{formatINR(b.total)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Linked Products Table */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-gray-900">Medicines Supplied ({products.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100 text-left text-xs tabular-nums">
            <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
              <tr>
                <th className="px-4 py-2.5">Medicine</th>
                <th className="px-4 py-2.5">Schedule</th>
                <th className="px-4 py-2.5">Batch / Exp</th>
                <th className="px-4 py-2.5 text-right">Stock</th>
                <th className="px-4 py-2.5 text-right">Purchase Rate</th>
                <th className="px-4 py-2.5 text-right">Selling Price</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {!products.length ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-500">No medicines linked to this supplier yet.</td></tr>
              ) : (
                products.map((p) => (
                  <tr key={p._id} className="hover:bg-gray-50">
                    <td className="px-4 py-2.5 font-semibold">
                      <Link href={`/admin/products/${p._id}`} className="text-gray-900 hover:text-forest hover:underline">{p.name}</Link>
                    </td>
                    <td className="px-4 py-2.5"><ScheduleBadge schedule={p.schedule || "OTC"} /></td>
                    <td className="px-4 py-2.5 text-gray-600">{p.batchNo || "—"} {p.expiryDate ? `· ${p.expiryDate}` : ""}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{p.stock}</td>
                    <td className="px-4 py-2.5 text-right text-gray-600">{p.purchasePrice ? formatINR(p.purchasePrice) : "—"}</td>
                    <td className="px-4 py-2.5 text-right font-bold text-gray-900">{formatINR(p.price)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AdminShell>
  );
}
