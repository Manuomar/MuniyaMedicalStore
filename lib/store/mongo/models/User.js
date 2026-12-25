import mongoose from "mongoose";
import { POLICY_VERSION } from "../../../constants";

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 160 },
    phone: { type: String, default: "", maxlength: 15 },
    address: { type: String, default: "", maxlength: 320 },
    passwordHash: { type: String, default: "" },
    consentAt: { type: Date, default: Date.now },
    consentVersion: { type: String, default: POLICY_VERSION },
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model("User", UserSchema);
