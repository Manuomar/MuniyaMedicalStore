"use client";
import { GRIEVANCE_STATUSES } from "../../../lib/constants";
import { formatDateIN } from "../../../lib/validate";

export default function GrievancesTab({ grievances = [], post }) {
  if (!grievances.length) {
    return (
      <div className="rounded-2xl border border-dashed border-sand bg-white p-10 text-center text-sm text-muted">
        No grievances or complaints submitted yet.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {grievances.map((g) => (
        <div
          key={g._id}
          className="space-y-2 rounded-2xl border border-sand bg-white p-5 text-xs shadow-xs"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <span className="font-mono font-bold text-forest">{g.ticketNo}</span> ·{" "}
              <span className="rounded-full bg-gold-soft px-2 py-0.5 font-semibold text-forest">
                {g.category}
              </span>{" "}
              · <span className="text-muted">{formatDateIN(g.createdAt, true)}</span>
              <div className="mt-1 text-sm font-semibold">
                {g.name} ({g.email}
                {g.phone ? ` · ${g.phone}` : ""})
              </div>
              {g.orderId && <div className="text-muted">Ref Order: {g.orderId}</div>}
            </div>
            <select
              value={g.status}
              onChange={(e) =>
                post(
                  "grievances",
                  { id: g._id, status: e.target.value, adminNote: g.adminNote },
                  "Grievance updated"
                )
              }
              className="rounded-lg border border-sand bg-ivory px-2.5 py-1.5 font-semibold"
            >
              {GRIEVANCE_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <p className="rounded-lg bg-ivory p-3 text-sm text-ink">{g.message}</p>
          <div className="flex gap-2">
            <input
              defaultValue={g.adminNote || ""}
              placeholder="Add resolution note..."
              id={`gnote-${g._id}`}
              className="flex-1 rounded-lg border border-sand px-3 py-1.5"
            />
            <button
              type="button"
              onClick={() => {
                const val = document.getElementById(`gnote-${g._id}`)?.value || "";
                post("grievances", { id: g._id, status: g.status, adminNote: val }, "Note saved");
              }}
              className="rounded-lg bg-forest px-3 py-1.5 font-semibold text-white"
            >
              Save Note
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
