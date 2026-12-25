import mongoose from "mongoose";

const OtpSchema = new mongoose.Schema({
  email: { type: String, unique: true },
  hash: String,
  tries: Number,
  sentAt: Date,
  expireAt: { type: Date, expires: 0 }, // Auto-deletes after 5 min via TTL index
});

export default mongoose.models.Otp || mongoose.model("Otp", OtpSchema);
