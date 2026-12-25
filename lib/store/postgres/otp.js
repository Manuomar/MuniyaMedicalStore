import { q } from "./connection";

export const otpGet = async (email) =>
  (await q('SELECT sent_at AS "sentAt" FROM otps WHERE email=$1', [email]))[0];

export const otpSave = (email, hash) =>
  q(
    `INSERT INTO otps VALUES ($1,$2,0,now(),now() + interval '5 minutes')
     ON CONFLICT (email) DO UPDATE SET hash=$2, tries=0, sent_at=now(), expire_at=now() + interval '5 minutes'`,
    [email, hash]
  );

export const otpDelete = (email) => q("DELETE FROM otps WHERE email=$1", [email]);

export const otpTry = async (email) =>
  (
    await q(
      "UPDATE otps SET tries=tries+1 WHERE email=$1 AND tries<5 AND expire_at>now() RETURNING hash",
      [email]
    )
  )[0];

export const otpUse = async (email, hash) =>
  (await q("DELETE FROM otps WHERE email=$1 AND hash=$2 RETURNING email", [email, hash])).length === 1;
