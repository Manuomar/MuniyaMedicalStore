import { newId, nextSeq, q } from "./connection";

// --- Grievances ---
export async function createGrievance(data) {
  const seq = await nextSeq("grievance");
  const ticketNo = `GRV-${String(seq).padStart(4, "0")}`;
  const id = newId();
  await q(
    `INSERT INTO grievances (id,ticket_no,name,email,phone,order_id,category,message,consent_at,consent_version)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [
      id,
      ticketNo,
      data.name,
      data.email,
      data.phone,
      data.orderId,
      data.category,
      data.message,
      data.consentAt || new Date(),
      data.consentVersion,
    ]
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
    adminNote: r.admin_note || "",
    acknowledgedAt: r.acknowledged_at,
    resolvedAt: r.resolved_at,
    createdAt: r.created_at,
  }));

export async function updateGrievance(id, { status, adminNote }) {
  const res = await q(
    `UPDATE grievances SET status=?, admin_note=?,
       acknowledged_at = CASE WHEN ?='Acknowledged' THEN NOW() ELSE acknowledged_at END,
       resolved_at = CASE WHEN ?='Resolved' THEN NOW() ELSE resolved_at END
     WHERE id=?`,
    [status, String(adminNote || "").slice(0, 1000), status, status, id]
  );
  return res.affectedRows > 0;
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
  adminNote: r.admin_note || "",
  createdAt: r.created_at,
});

export async function createRxInquiry(data) {
  const seq = await nextSeq("rxinq");
  const ticketNo = `RX-${String(seq).padStart(4, "0")}`;
  const id = newId();
  await q(
    `INSERT INTO rx_inquiries (id,ticket_no,email,name,phone,notes,rx_id,rx_type,consent_at,consent_version)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [
      id,
      ticketNo,
      data.email,
      data.name,
      data.phone,
      data.notes,
      data.rxFile?.id || null,
      data.rxFile?.type || null,
      data.consentAt || new Date(),
      data.consentVersion,
    ]
  );
  return { id, ticketNo };
}

export const listRxInquiries = async () =>
  (await q("SELECT * FROM rx_inquiries ORDER BY created_at DESC LIMIT 200")).map(mapInq);

export const getRxInquiry = async (id) => {
  const rows = await q("SELECT * FROM rx_inquiries WHERE id=?", [id]);
  return rows[0] ? mapInq(rows[0]) : null;
};

export async function updateRxInquiry(id, { status, adminNote }) {
  const res = await q(
    "UPDATE rx_inquiries SET status=?, admin_note=? WHERE id=?",
    [status, String(adminNote || "").slice(0, 600), id]
  );
  return res.affectedRows > 0;
}

// --- Audit Logs ---
export async function logAudit(entry) {
  try {
    await q(
      "INSERT INTO audit_logs (id,actor,action,target,details,ip) VALUES (?,?,?,?,?,?)",
      [
        newId(),
        String(entry.actor || "system").slice(0, 120),
        String(entry.action || "").slice(0, 80),
        String(entry.target || "").slice(0, 160),
        String(entry.details || "").slice(0, 400),
        String(entry.ip || "").slice(0, 64),
      ]
    );
  } catch {
    // never block primary flow
  }
}

export const listAuditLogs = async (limit = 150) => {
  const safeLimit = Math.max(1, Math.min(500, Math.floor(Number(limit) || 150)));
  return (await q(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ${safeLimit}`)).map((r) => ({
    _id: r.id,
    actor: r.actor,
    action: r.action,
    target: r.target,
    details: r.details,
    ip: r.ip,
    createdAt: r.created_at,
  }));
};
