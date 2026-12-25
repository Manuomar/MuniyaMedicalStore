"use client";
import { Download } from "lucide-react";

export default function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-lg bg-forest px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest-light noprint"
    >
      <Download className="h-4 w-4" /> Download / Save as PDF
    </button>
  );
}
