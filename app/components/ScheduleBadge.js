import { SCHEDULES } from "../../lib/constants";

const DOT = {
  OTC: "bg-emerald-600",
  H: "bg-amber-600",
  H1: "bg-red-600",
  X: "bg-rose-800",
};

const PILL = {
  OTC: "bg-emerald-50 text-emerald-800",
  H: "bg-amber-50 text-amber-900",
  H1: "bg-red-50 text-red-800",
  X: "bg-rose-100 text-rose-900",
};

export default function ScheduleBadge({ schedule = "OTC", showFull = false }) {
  const code = SCHEDULES[schedule] ? schedule : "OTC";
  const meta = SCHEDULES[code];

  return (
    <span
      title={meta.fullLabel}
      className={`inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
        PILL[code] || PILL.OTC
      }`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT[code] || DOT.OTC}`} aria-hidden="true" />
      <span>{showFull ? meta.fullLabel : meta.label}</span>
    </span>
  );
}
