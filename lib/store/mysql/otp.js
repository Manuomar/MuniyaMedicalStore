import { q } from "./connection";

export const otpGet = async (email) =>
  (await q("SELECT sent_at AS sentAt FROM otps WHERE email=?", [email]))[0];

export const otpSave = (email, hash) =>
  q(
    `INSERT INTO otps (email, hash, tries, sent_at, expire_at)
     VALUES (?, ?, 0, NOW(), DATE_ADD(NOW(), INTERVAL 5 MINUTE))
     ON DUPLICATE KEY UPDATE hash=VALUES(hash), tries=0, sent_at=NOW(), expire_at=DATE_ADD(NOW(), INTERVAL 5 MINUTE)`,
    [email, hash]
  );

export const otpDelete = (email) => q("DELETE FROM otps WHERE email=?", [email]);

export async function otpTry(email) {
  const res = await q(
    "UPDATE otps SET tries = tries + 1 WHERE email=? AND tries < 5 AND expire_at > NOW()",
    [email]
  );
  if (!res.affectedRows) return undefined;
  return (await q("SELECT hash FROM otps WHERE email=?", [email]))[0];
}

export async function otpUse(email, hash) {
  const res = await q("DELETE FROM otps WHERE email=? AND hash=?", [email, hash]);
  return res.affectedRows === 1;
}
