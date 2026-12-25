import AdminShell from "../../../../components/admin/AdminShell";
import CategoryForm from "../../../../components/admin/CategoryForm";

export default async function EditCategoryPage({ params }) {
  const { id } = await params;
  return (
    <AdminShell
      title="Edit Category"
      subtitle="Update category name, description, or visibility status."
    >
      <CategoryForm categoryId={id} />
    </AdminShell>
  );
}
