import User from "./models/User";
import { plain } from "./connection";

export async function findUserByEmail(email) {
  const doc = await User.findOne({ email: String(email || "").trim().toLowerCase() }).lean();
  return plain(doc);
}

export async function findPublicUserByEmail(email) {
  const doc = await User.findOne(
    { email: String(email || "").trim().toLowerCase() },
    { passwordHash: 0 }
  ).lean();
  return plain(doc);
}

export async function createUser(data) {
  const doc = await User.create({
    name: data.name,
    email: String(data.email).trim().toLowerCase(),
    phone: data.phone || "",
    address: data.address || "",
    passwordHash: data.passwordHash || "",
    consentAt: data.consentAt || new Date(),
    consentVersion: data.consentVersion,
  });
  return {
    _id: String(doc._id),
    name: doc.name,
    email: doc.email,
    phone: doc.phone,
    address: doc.address || "",
  };
}

// Security: email and phone are intentionally immutable here
export async function updateUserProfile(email, { name, address }) {
  const key = String(email || "").trim().toLowerCase();
  const doc = await User.findOneAndUpdate(
    { email: key },
    { $set: { name, address } },
    { new: true, projection: { passwordHash: 0 }, runValidators: true }
  ).lean();
  if (doc) return plain(doc);
  // Support OTP-only users who don't yet have a User document
  const created = await User.create({
    name,
    email: key,
    phone: "",
    address,
    passwordHash: "",
  });
  return {
    _id: String(created._id),
    name: created.name,
    email: created.email,
    phone: "",
    address: created.address || "",
  };
}
