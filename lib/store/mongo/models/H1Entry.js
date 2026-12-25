import mongoose from "mongoose";

// Rule 65(3)(h) Schedule H1 Register — mandatory 3-year retention
const H1EntrySchema = new mongoose.Schema(
  {
    serialNo: { type: Number, required: true },
    orderId: { type: String, required: true, index: true },
    pid: { type: String, default: "" },
    invoiceNo: { type: String, default: "" },
    supplyDate: { type: Date, default: Date.now },
    prescriberName: { type: String, default: "" },
    prescriberAddress: { type: String, default: "" },
    patientName: { type: String, default: "" },
    patientAddress: { type: String, default: "" },
    medicineName: { type: String, required: true },
    batchNo: { type: String, default: "" },
    expiryDate: { type: String, default: "" },
    qty: { type: Number, required: true },
    verifiedBy: { type: String, default: "" },
  },
  { timestamps: true }
);

export default mongoose.models.H1Entry || mongoose.model("H1Entry", H1EntrySchema);
