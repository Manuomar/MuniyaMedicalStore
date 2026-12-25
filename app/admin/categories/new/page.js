import AdminShell from "../../../components/admin/AdminShell";
import CategoryForm from "../../../components/admin/CategoryForm";

export default async function NewCategoryPage({ searchParams }) {
  const sp = await searchParams;
  const parentId = typeof sp?.parentId === "string" ? sp.parentId : "";

  return (
    <AdminShell
      title={parentId ? "Add Sub-Category" : "Add Category"}
      subtitle="Create a category with default HSN code, GST %, drug schedule, and low-stock alert."
    >
      <CategoryForm initialParentId={parentId} />
    </AdminShell>
  );
}
