"use client";
import { useEffect, useState } from "react";
import AdminShell from "../../components/admin/AdminShell";
import QrStandeeTab from "../../components/admin/QrStandeeTab";

export default function AdminQrPage() {
  const [settings, setSettings] = useState({});

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => (r.status === 401 ? (location.href = "/admin/login") : r.json()))
      .then((d) => d && !d.error && setSettings(d));
  }, []);

  return (
    <AdminShell title="Billing Counter QR Standee" subtitle="Print an A4/A5 QR poster pointing directly to your login-free /compliance page.">
      <QrStandeeTab settings={settings} />
    </AdminShell>
  );
}
