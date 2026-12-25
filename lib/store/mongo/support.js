import Grievance from "./models/Grievance";
import RxInquiry from "./models/RxInquiry";
import AuditLog from "./models/AuditLog";
import { many, nextSeq, plain } from "./connection";

// --- Grievances (E-Commerce Rules 2020 & DPDP Act 2023) ---
export async function createGrievance(data) {
  const seq = await nextSeq("grievance");
  const ticketNo = `GRV-${String(seq).padStart(4, "0")}`;
  const doc = await Grievance.create({ ...data, ticketNo, status: "Open" });
  return { id: String(doc._id), ticketNo };
}

export const listGrievances = () => many(Grievance.find().sort({ createdAt: -1 }).limit(200));

export async function updateGrievance(id, { status, adminNote }) {
  const patch = { status, adminNote: String(adminNote || "").trim().slice(0, 1000) };
  if (status === "Acknowledged") patch.acknowledgedAt = new Date();
  if (status === "Resolved") patch.resolvedAt = new Date();
  const doc = await Grievance.findByIdAndUpdate(id, patch, { runValidators: true });
  return Boolean(doc);
}

// --- Quick Rx Upload Inquiries ---
export async function createRxInquiry(data) {
  const seq = await nextSeq("rxinq");
  const ticketNo = `RX-${String(seq).padStart(4, "0")}`;
  const doc = await RxInquiry.create({ ...data, ticketNo, status: "New" });
  return { id: String(doc._id), ticketNo };
}

export const listRxInquiries = () => many(RxInquiry.find().sort({ createdAt: -1 }).limit(200));

export const getRxInquiry = async (id) => plain(await RxInquiry.findById(id).lean());

export async function updateRxInquiry(id, { status, adminNote }) {
  const doc = await RxInquiry.findByIdAndUpdate(
    id,
    { status, adminNote: String(adminNote || "").trim().slice(0, 600) },
    { runValidators: true }
  );
  return Boolean(doc);
}

// --- Immutable Audit Logs ---
export async function logAudit(entry) {
  try {
    await AuditLog.create({
      actor: String(entry.actor || "system").slice(0, 120),
      action: String(entry.action || "").slice(0, 80),
      target: String(entry.target || "").slice(0, 120),
      details: String(entry.details || "").slice(0, 400),
      ip: String(entry.ip || "").slice(0, 64),
    });
  } catch {
    // never block primary flow on audit write failure
  }
}

export const listAuditLogs = (limit = 150) =>
  many(AuditLog.find().sort({ createdAt: -1 }).limit(limit));
