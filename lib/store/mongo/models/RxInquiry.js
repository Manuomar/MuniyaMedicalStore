import mongoose from "mongoose";

const RxInquirySchema = new mongoose.Schema(
  {
    ticketNo: { type: String, unique: true },
    email: String,
    name: String,
    phone: String,
    notes: String,
    rxFile: { id: String, type: { type: String } },
    status: { type: String, default: "New", enum: ["New", "Contacted", "Completed", "Closed"] },
    adminNote: { type: String, default: "" },
    consentAt: Date,
    consentVersion: String,
  },
  { timestamps: true }
);

export default mongoose.models.RxInquiry || mongoose.model("RxInquiry", RxInquirySchema);
