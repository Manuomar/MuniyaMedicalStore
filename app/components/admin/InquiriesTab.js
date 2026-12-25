"use client";
import { INQUIRY_STATUSES } from "../../../lib/constants";
import { formatDateIN } from "../../../lib/validate";

export default function InquiriesTab({ inquiries = [], post }) {
  if (!inquiries.length) {
    return (
      <div className="rounded-2xl border border-dashed border-sand bg-white p-10 text-center text-sm text-muted">
        No prescription inquiries received yet.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {inquiries.map((iq) => (
        <div
          key={iq._id}
          className="space-y-2 rounded-2xl border border-sand bg-white p-5 text-xs shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-mono font-bold text-forest">{iq.ticketNo}</span> ·{" "}
              <span className="text-muted">{formatDateIN(iq.createdAt, true)}</span>
              <div className="mt-0.5 text-sm font-semibold">
                {iq.name} · {iq.phone} · {iq.email}
              </div>
            </div>
            <select
              value={iq.status}
              onChange={(e) =>
                post(
                  "inquiries",
                  { id: iq._id, status: e.target.value, adminNote: iq.adminNote },
                  "Inquiry updated"
                )
              }
              className="rounded-lg border border-sand bg-ivory px-2.5 py-1.5 font-semibold"
            >
              {INQUIRY_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          {iq.notes && <p className="rounded-lg bg-ivory p-2.5 text-ink">{iq.notes}</p>}
          {iq.rxFile?.id && (
            <a
              href={`/api/admin/rx?inqId=${iq._id}`}
              className="inline-flex items-center gap-1 rounded-lg bg-forest px-3 py-1.5 font-semibold text-white hover:bg-forest-light"
            >
              Download Prescription
            </a>
          )}
        </div>
      ))}
    </div>
  );
}
