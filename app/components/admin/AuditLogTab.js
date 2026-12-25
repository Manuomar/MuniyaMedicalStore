"use client";
import { formatDateIN } from "../../../lib/validate";

export default function AuditLogTab({ logs = [] }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-sand bg-white shadow-xs">
      <table className="min-w-full divide-y divide-sand text-left text-xs">
        <thead className="bg-ivory text-[11px] font-semibold uppercase tracking-wide text-forest">
          <tr>
            <th className="px-3 py-3">Time</th>
            <th className="px-3 py-3">Actor</th>
            <th className="px-3 py-3">Action</th>
            <th className="px-3 py-3">Target</th>
            <th className="px-3 py-3">Details</th>
            <th className="px-3 py-3">IP</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-sand/60">
          {!logs.length ? (
            <tr>
              <td colSpan={6} className="px-4 py-8 text-center text-muted">
                No audit events recorded yet.
              </td>
            </tr>
          ) : (
            logs.map((a) => (
              <tr key={a._id}>
                <td className="whitespace-nowrap px-3 py-2 text-muted">
                  {formatDateIN(a.createdAt, true)}
                </td>
                <td className="px-3 py-2 font-medium">{a.actor}</td>
                <td className="px-3 py-2 font-mono font-semibold text-forest">{a.action}</td>
                <td className="px-3 py-2">{a.target}</td>
                <td className="px-3 py-2 text-muted">{a.details}</td>
                <td className="px-3 py-2 font-mono text-muted">{a.ip}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
