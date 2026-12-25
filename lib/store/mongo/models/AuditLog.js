import mongoose from "mongoose";

const AuditLogSchema = new mongoose.Schema(
  {
    actor: String,
    action: String,
    target: String,
    details: String,
    ip: String,
  },
  { timestamps: true }
);

export default mongoose.models.AuditLog || mongoose.model("AuditLog", AuditLogSchema);
