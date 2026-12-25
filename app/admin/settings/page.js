"use client";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, AlertTriangle } from "lucide-react";
import AdminShell from "../../components/admin/AdminShell";
import SettingsTab from "../../components/admin/SettingsTab";

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState({});
  const [toast, setToast] = useState({ type: "", text: "" });

  const showToast = useCallback((type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast((c) => (c.text === text ? { type: "", text: "" } : c)), 4000);
  }, []);

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/settings");
    if (r.status === 401) return (location.href = "/admin/login");
    const d = await r.json();
    if (d && !d.error) setSettings(d);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function post(path, body, okText) {
    const r = await fetch(`/api/admin/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      showToast("success", okText);
      await load();
      return true;
    }
    showToast("error", j.error || "Could not save settings.");
    return false;
  }

  return (
    <AdminShell title="Settings & Compliance" subtitle="Edit store info, drug licences, pharmacist roster, GSTIN, and grievance officer details.">
      {toast.text && (
        <div role="status" className={`flex items-center gap-2 rounded-lg border p-3.5 text-sm font-medium ${toast.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-800"}`}>
          {toast.type === "success" ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
          {toast.text}
        </div>
      )}
      <SettingsTab settings={settings} post={post} onToast={showToast} />
    </AdminShell>
  );
}
