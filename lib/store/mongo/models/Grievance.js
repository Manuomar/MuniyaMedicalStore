import mongoose from "mongoose";

const GrievanceSchema = new mongoose.Schema(
  {
    ticketNo: { type: String, unique: true },
    name: String,
    email: String,
    phone: String,
    orderId: String,
    category: String,
    message: String,
    status: { type: String, default: "Open", enum: ["Open", "Acknowledged", "Resolved"] },
    adminNote: { type: String, default: "" },
    consentAt: Date,
    consentVersion: String,
    acknowledgedAt: Date,
    resolvedAt: Date,
  },
  { timestamps: true }
);

export default mongoose.models.Grievance || mongoose.model("Grievance", GrievanceSchema);
