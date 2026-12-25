import { newId, nextSeq, q } from "./connection";

// --- Grievances ---
export async function createGrievance(data) {
  const seq = await nextSeq("grievance");
  const ticketNo = `GRV-${String(seq).padStart(4, "0")}`;
  const id = newId();
  await q(
    `INSERT INTO grievances (id,ticket_no,name,email,phone,order_id,category,message,consent_at,consent_version)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [id, ticketNo, data.name, data.email, data.phone, data.orderId, data.category, data.message, data.consentAt, data.consentVersion]
  );
  return { id, ticketNo };
}

export const listGrievances = async () =>
  (await q("SELECT * FROM grievances ORDER BY created_at DESC LIMIT 200")).map((r) => ({
    _id: r.id,
    ticketNo: r.ticket_no,
    name: r.name,
    email: r.email,
    phone: r.phone,
    orderId: r.order_id,
    category: r.category,
    message: r.message,
    status: r.status,
    adminNote: r.admin_note,
    acknowledgedAt: r.acknowledged_at,
    resolvedAt: r.resolved_at,
    createdAt: r.created_at,
  }));

export async function updateGrievance(id, { status, adminNote }) {
  const rows = await q(
    `UPDATE grievances SET status=$2, admin_note=$3,
       acknowledged_at = CASE WHEN $2='Acknowledged' THEN now() ELSE acknowledged_at END,
       resolved_at = CASE WHEN $2='Resolved' THEN now() ELSE resolved_at END
     WHERE id=$1 RETURNING id`,
    [id, status, String(adminNote || "").slice(0, 1000)]
  );
  return rows.length > 0;
}

// --- Rx Inquiries ---
const mapInq = (r) => ({
  _id: r.id,
  ticketNo: r.ticket_no,
  email: r.email,
  name: r.name,
  phone: r.phone,
  notes: r.notes,
  rxFile: r.rx_id ? { id: r.rx_id, type: r.rx_type } : undefined,
  status: r.status,
  adminNote: r.admin_note,
  createdAt: r.created_at,
});

export async function createRxInquiry(data) {
  const seq = await nextSeq("rxinq");
  const ticketNo = `RX-${String(seq).padStart(4, "0")}`;
  const id = newId();
  await q(
    `INSERT INTO rx_inquiries (id,ticket_no,email,name,phone,notes,rx_id,rx_type,consent_at,consent_version)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [id, ticketNo, data.email, data.name, data.phone, data.notes, data.rxFile?.id || null, data.rxFile?.type || null, data.consentAt, data.consentVersion]
  );
  return { id, ticketNo };
}

export const listRxInquiries = async () =>
  (await q("SELECT * FROM rx_inquiries ORDER BY created_at DESC LIMIT 200")).map(mapInq);

export const getRxInquiry = async (id) => {
  const rows = await q("SELECT * FROM rx_inquiries WHERE id=$1", [id]);
  return rows[0] ? mapInq(rows[0]) : null;
};

export async function updateRxInquiry(id, { status, adminNote }) {
  const rows = await q(
    "UPDATE rx_inquiries SET status=$2, admin_note=$3 WHERE id=$1 RETURNING id",
    [id, status, String(adminNote || "").slice(0, 600)]
  );
  return rows.length > 0;
}

// --- Audit Logs ---
export async function logAudit(entry) {
  try {
    await q(
      "INSERT INTO audit_logs (id,actor,action,target,details,ip) VALUES ($1,$2,$3,$4,$5,$6)",
      [
        newId(),
        String(entry.actor || "system").slice(0, 120),
        String(entry.action || "").slice(0, 80),
        String(entry.target || "").slice(0, 120),
        String(entry.details || "").slice(0, 400),
        String(entry.ip || "").slice(0, 64),
      ]
    );
  } catch {
    // never block primary flow
  }
}

export const listAuditLogs = async (limit = 150) =>
  (await q("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT $1", [limit])).map((r) => ({
    _id: r.id,
    actor: r.actor,
    action: r.action,
    target: r.target,
    details: r.details,
    ip: r.ip,
    createdAt: r.created_at,
  }));
