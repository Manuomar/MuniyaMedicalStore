"use client";
import { Printer } from "lucide-react";

export default function Print() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-forest-light noprint"
    >
      <Printer className="h-4 w-4" /> Print / Save as PDF
    </button>
  );
}
