import mongoose from "mongoose";

const AgentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 100 },
    company: { type: String, default: "", maxlength: 120 },
    phone: { type: String, default: "", maxlength: 20 },
    email: { type: String, default: "", maxlength: 120 },
    gstin: { type: String, default: "", maxlength: 20 },
    drugLicenseNo: { type: String, default: "", maxlength: 60 },
    address: { type: String, default: "", maxlength: 260 },
    notes: { type: String, default: "", maxlength: 400 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.models.Agent || mongoose.model("Agent", AgentSchema);
