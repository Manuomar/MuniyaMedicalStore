import AdminShell from "../../../components/admin/AdminShell";
import PurchaseBillForm from "../../../components/admin/PurchaseBillForm";

export default async function NewPurchaseBillPage({ searchParams }) {
  const sp = await searchParams;
  const initialAgentId = typeof sp?.agentId === "string" ? sp.agentId : "";
  const initialPid = typeof sp?.pid === "string" ? sp.pid : "";

  return (
    <AdminShell
      title="Add Purchase Bill"
      subtitle="Enter supplier invoice details and line items to automatically add stock (or auto-create new medicines)."
    >
      <PurchaseBillForm initialAgentId={initialAgentId} initialPid={initialPid} />
    </AdminShell>
  );
}
