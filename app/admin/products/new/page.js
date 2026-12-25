import AdminShell from "../../../components/admin/AdminShell";
import ProductForm from "../../../components/admin/ProductForm";

export default function NewProductPage() {
  return (
    <AdminShell
      title="Add New Product"
      subtitle="Add a medicine or healthcare item to inventory (supplier/agent is optional)."
    >
      <ProductForm />
    </AdminShell>
  );
}
