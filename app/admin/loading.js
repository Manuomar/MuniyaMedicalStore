import { AdminSkeleton } from "../components/Skeletons";

export default function AdminLoading() {
  return (
    <div className="flex min-h-screen bg-gray-50">
      <div className="hidden w-60 shrink-0 border-r border-gray-200 bg-white p-4 space-y-3 lg:block">
        <div className="skeleton-shimmer h-10 w-full rounded-lg" />
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="skeleton-shimmer h-8 w-full rounded-lg" />
        ))}
      </div>
      <AdminSkeleton />
    </div>
  );
}
