import { newId, q } from "./connection";

const mapUser = (r, includeHash = false) =>
  r && {
    _id: r.id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    address: r.address || "",
    ...(includeHash ? { passwordHash: r.password_hash } : {}),
    consentAt: r.consent_at,
    consentVersion: r.consent_version,
    createdAt: r.created_at,
  };

export async function findUserByEmail(email) {
  const rows = await q("SELECT * FROM users WHERE email=$1", [
    String(email || "").trim().toLowerCase(),
  ]);
  return mapUser(rows[0], true);
}

export async function findPublicUserByEmail(email) {
  const rows = await q("SELECT * FROM users WHERE email=$1", [
    String(email || "").trim().toLowerCase(),
  ]);
  return mapUser(rows[0], false);
}

export async function createUser(data) {
  const id = newId();
  const email = String(data.email).trim().toLowerCase();
  await q(
    `INSERT INTO users (id, name, email, phone, address, password_hash, consent_at, consent_version)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      id,
      data.name,
      email,
      data.phone || "",
      data.address || "",
      data.passwordHash || "",
      data.consentAt || new Date(),
      data.consentVersion,
    ]
  );
  return { _id: id, name: data.name, email, phone: data.phone || "", address: data.address || "" };
}

// Security: email and phone are intentionally immutable here
export async function updateUserProfile(email, { name, address }) {
  const key = String(email || "").trim().toLowerCase();
  const rows = await q(
    `UPDATE users SET name=$2, address=$3 WHERE email=$1 RETURNING *`,
    [key, name, address]
  );
  if (rows[0]) return mapUser(rows[0], false);
  return createUser({ name, email: key, phone: "", address, passwordHash: "" });
}
