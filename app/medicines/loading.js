import { CatalogSkeleton } from "../components/Skeletons";

export default function MedicinesLoading() {
  return (
    <div className="min-h-screen bg-white">
      <CatalogSkeleton count={10} />
    </div>
  );
}
