import AdminShell from "../../../../components/admin/AdminShell";
import ProductForm from "../../../../components/admin/ProductForm";

export default async function EditProductPage({ params }) {
  const { id } = await params;
  return (
    <AdminShell
      title="Edit Product"
      subtitle="Update medicine details, pricing, schedule, or supplier. For adding stock, prefer creating a Purchase Bill."
    >
      <ProductForm productId={id} />
    </AdminShell>
  );
}
