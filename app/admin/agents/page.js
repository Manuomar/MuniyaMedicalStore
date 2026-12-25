"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search, Pencil, EyeOff, Eye, Truck, CheckCircle2, FileCheck2, ShieldCheck } from "lucide-react";
import AdminShell from "../../components/admin/AdminShell";
import AdminSearchBar from "../../components/admin/AdminSearchBar";
import Pagination from "../../components/admin/Pagination";

export default function AdminAgentsPage() {
  const [agents, setAgents] = useState([]);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("All"); // "All" | "active" | "gstin" | "dl"
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/agents");
    if (r.status === 401) return (location.href = "/admin/login");
    const data = await r.json();
    if (Array.isArray(data)) setAgents(data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => ({
    total: agents.length,
    active: agents.filter((a) => a.active !== false).length,
    inactive: agents.filter((a) => a.active === false).length,
    withGstin: agents.filter((a) => Boolean(a.gstin?.trim())).length,
    withDl: agents.filter((a) => Boolean(a.drugLicenseNo?.trim())).length,
  }), [agents]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = agents.filter((a) => {
      if (statusFilter === "active" && a.active === false) return false;
      if (statusFilter === "inactive" && a.active !== false) return false;
      if (statusFilter === "gstin" && !a.gstin?.trim()) return false;
      if (statusFilter === "dl" && !a.drugLicenseNo?.trim()) return false;
      return (
        !s ||
        `${a.name} ${a.company || ""} ${a.phone || ""} ${a.gstin || ""}`
          .toLowerCase()
          .includes(s)
      );
    });
    // Always keep inactive / hidden suppliers at the bottom of the queue
    return [...list].sort((a, b) => Number(a.active === false) - Number(b.active === false));
  }, [agents, q, statusFilter]);

  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  /* Hard delete disabled for audit integrity — use Hide / Show instead
  async function remove(a) {
    if (!confirm(`Delete agent "${a.name}"?`)) return;
    const r = await fetch("/api/admin/agents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ _id: a._id, remove: true }),
    });
    if (r.ok) {
      setMsg(`Deleted "${a.name}".`);
      load();
    }
  }
  */

  async function toggleActive(a) {
    const nextActive = a.active === false;
    const r = await fetch("/api/admin/agents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...a, active: nextActive }),
    });
    if (r.ok) {
      setMsg(`${nextActive ? "Shown" : "Hidden"} "${a.name}".`);
      load();
    }
  }

  return (
    <AdminShell
      title="Agents / Suppliers"
      subtitle="Maintain medicine distributors and stockists. Select them optionally when adding products."
      actions={
        <Link
          href="/admin/agents/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-4 py-2 text-xs font-semibold text-white hover:bg-forest-light"
        >
          <Plus className="h-4 w-4" /> Add Agent
        </Link>
      }
    >
      {msg && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          {msg}
        </div>
      )}

      {/* Supplier Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <button
          type="button"
          onClick={() => { setStatusFilter("All"); setPage(1); }}
          className={`rounded-xl border p-3.5 text-left transition ${statusFilter === "All" ? "border-forest bg-gold-soft" : "border-gray-200 bg-white hover:border-forest"}`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500">
            <Truck className="h-3.5 w-3.5 text-forest" /> Total Suppliers
          </div>
          <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{stats.total}</div>
        </button>

        <button
          type="button"
          onClick={() => { setStatusFilter(statusFilter === "active" ? "All" : "active"); setPage(1); }}
          className={`rounded-xl border p-3.5 text-left transition ${statusFilter === "active" ? "border-emerald-500 bg-emerald-50" : "border-emerald-200 bg-emerald-50/40 hover:border-emerald-400"}`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5" /> Active
          </div>
          <div className="mt-1 text-xl font-bold text-emerald-950 tabular-nums">{stats.active}</div>
        </button>

        <button
          type="button"
          onClick={() => { setStatusFilter(statusFilter === "inactive" ? "All" : "inactive"); setPage(1); }}
          className={`rounded-xl border p-3.5 text-left transition ${statusFilter === "inactive" ? "border-gray-500 bg-gray-100" : "border-gray-200 bg-white hover:border-gray-400"}`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-600">
            <EyeOff className="h-3.5 w-3.5" /> Inactive / Hidden
          </div>
          <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{stats.inactive}</div>
        </button>

        <button
          type="button"
          onClick={() => { setStatusFilter(statusFilter === "gstin" ? "All" : "gstin"); setPage(1); }}
          className={`rounded-xl border p-3.5 text-left transition ${statusFilter === "gstin" ? "border-indigo-500 bg-indigo-50" : "border-gray-200 bg-white hover:border-indigo-400"}`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-indigo-800">
            <FileCheck2 className="h-3.5 w-3.5" /> With GSTIN
          </div>
          <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{stats.withGstin}</div>
        </button>

        <button
          type="button"
          onClick={() => { setStatusFilter(statusFilter === "dl" ? "All" : "dl"); setPage(1); }}
          className={`rounded-xl border p-3.5 text-left transition ${statusFilter === "dl" ? "border-sky-500 bg-sky-50" : "border-gray-200 bg-white hover:border-sky-400"}`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-sky-800">
            <ShieldCheck className="h-3.5 w-3.5" /> With Wholesale DL
          </div>
          <div className="mt-1 text-xl font-bold text-gray-900 tabular-nums">{stats.withDl}</div>
        </button>
      </div>

      <AdminSearchBar
        value={q}
        onSearch={(val) => {
          setQ(val);
          setPage(1);
        }}
        placeholder="Search agent, company, phone, GSTIN..."
        className="max-w-md"
      />

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-left text-xs">
            <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
              <tr>
                <th className="px-4 py-3">Agent Name</th>
                <th className="px-4 py-3">Company / Agency</th>
                <th className="px-4 py-3">Phone / Email</th>
                <th className="px-4 py-3">GSTIN / Wholesale DL</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {!pageRows.length ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                    No agents added yet. Click &ldquo;Add Agent&rdquo; to add your first supplier.
                  </td>
                </tr>
              ) : (
                pageRows.map((a) => (
                  <tr key={a._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-semibold text-gray-900">
                      <Link href={`/admin/agents/${a._id}`} className="hover:text-forest hover:underline">
                        {a.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-gray-700">{a.company || "—"}</td>
                    <td className="px-4 py-3">
                      <div>{a.phone || "—"}</div>
                      <div className="text-[11px] text-gray-500">{a.email || ""}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono">{a.gstin || "—"}</div>
                      <div className="text-[11px] text-gray-500">{a.drugLicenseNo || ""}</div>
                    </td>
                    <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            a.active !== false
                              ? "bg-emerald-50 text-emerald-800"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {a.active !== false ? "Active" : "Hidden"}
                        </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <Link
                        href={`/admin/agents/${a._id}`}
                        title="View Supplier Details & Bills"
                        className="mr-1 inline-flex items-center gap-1 rounded-md border border-gray-200 px-2 py-1.5 font-semibold text-gray-800 hover:bg-gray-100"
                      >
                        <Eye className="h-3.5 w-3.5" /> View
                      </Link>
                      <Link
                        href={`/admin/agents/${a._id}/edit`}
                        title="Edit"
                        className="mr-1 inline-flex items-center rounded-md border border-gray-200 p-1.5 text-gray-700 hover:bg-gray-100"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggleActive(a)}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1.5 font-semibold ${
                          a.active !== false
                            ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                            : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                        }`}
                        title={a.active !== false ? "Hide supplier" : "Show supplier"}
                      >
                        {a.active !== false ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        {a.active !== false ? "Hide" : "Show"}
                      </button>
                      {/* Hard delete commented out — use Hide/Show to preserve bill history
                      <button type="button" onClick={() => remove(a)} title="Delete">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      */}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          total={filtered.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(n) => {
            setPageSize(n);
            setPage(1);
          }}
        />
      </div>
    </AdminShell>
  );
}
