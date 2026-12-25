import AdminShell from "../../../../components/admin/AdminShell";
import AgentForm from "../../../../components/admin/AgentForm";

export default async function EditAgentPage({ params }) {
  const { id } = await params;
  return (
    <AdminShell title="Edit Supplier / Agent" subtitle="Update distributor contact or licence info.">
      <AgentForm agentId={id} />
    </AdminShell>
  );
}
