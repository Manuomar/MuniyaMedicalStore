import AdminShell from "../../../components/admin/AdminShell";
import PurchaseBillForm from "../../../components/admin/PurchaseBillForm";

export default async function EditPurchaseBillPage({ params }) {
  const { id } = await params;
  return (
    <AdminShell
      title="Modify Purchase Bill"
      subtitle="Updating line items automatically reverses old stock and applies the new quantities."
    >
      <PurchaseBillForm billId={id} />
    </AdminShell>
  );
}
