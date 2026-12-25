export default function Loading() {
  return (
    <div className="bg-hero-aura min-h-[70vh] w-full">
      <div className="mx-auto max-w-7xl space-y-12 px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <div className="skeleton-shimmer h-4 w-44 rounded-full" />
            <div className="skeleton-shimmer h-12 w-full rounded-xl" />
            <div className="skeleton-shimmer h-12 w-4/5 rounded-xl" />
            <div className="skeleton-shimmer h-4 w-3/4 rounded" />
            <div className="flex gap-3 pt-2">
              <div className="skeleton-shimmer h-11 w-36 rounded-lg" />
              <div className="skeleton-shimmer h-11 w-36 rounded-lg" />
            </div>
          </div>
          <div className="lg:col-span-6">
            <div className="skeleton-shimmer aspect-[4/3] w-full rounded-2xl" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton-shimmer h-20 rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
