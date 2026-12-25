import AdminShell from "../../../components/admin/AdminShell";
import AgentForm from "../../../components/admin/AgentForm";

export default function NewAgentPage() {
  return (
    <AdminShell title="Add Supplier / Agent" subtitle="Record a distributor or agency contact.">
      <AgentForm />
    </AdminShell>
  );
}
