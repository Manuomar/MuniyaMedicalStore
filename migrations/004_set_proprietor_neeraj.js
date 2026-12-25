// Migration 004: Set Proprietor to Neeraj Gupta and remove placeholder demo names/licences.
export const id = "004_set_proprietor_neeraj";
export const name = "Set proprietor Neeraj Gupta and clear placeholder names/licences";

const PERSONAL_PATCH = {
  storeName: "Muniya Medical Store",
  legalName: "Muniya Medical Store",
  licenceHolderName: "Neeraj Gupta",
  licenceHolderAddress: "Pailani Bus Stop, Bharuwa Sumerpur, Uttar Pradesh",
};

const GRIEVANCE_PATCH = {
  grievanceName: "Neeraj Gupta",
  grievanceDesignation: "Proprietor",
  grievanceAddress: "Pailani Bus Stop, Bharuwa Sumerpur, Uttar Pradesh",
};

const LICENCES_PATCH = {
  pharmacists: [],
};

export async function mongo(mongooseConn) {
  const col = mongooseConn.db.collection("settings");
  await col.updateOne({ _key: "personal" }, { $set: PERSONAL_PATCH }, { upsert: true });
  await col.updateOne({ _key: "grievance" }, { $set: GRIEVANCE_PATCH }, { upsert: true });
  await col.updateOne({ _key: "licences" }, { $set: LICENCES_PATCH }, { upsert: true });
}

export async function postgres(client) {
  for (const [key, patch] of [
    ["personal", PERSONAL_PATCH],
    ["grievance", GRIEVANCE_PATCH],
    ["licences", LICENCES_PATCH],
  ]) {
    await client.query(
      `INSERT INTO store_settings (key, data) VALUES ($1, $2::jsonb)
       ON CONFLICT (key) DO UPDATE SET data = store_settings.data || $2::jsonb`,
      [key, JSON.stringify(patch)]
    );
  }
}

export async function mysql(conn) {
  for (const [key, patch] of [
    ["personal", PERSONAL_PATCH],
    ["grievance", GRIEVANCE_PATCH],
    ["licences", LICENCES_PATCH],
  ]) {
    await conn.execute(
      `INSERT INTO store_settings (skey, data) VALUES (?, CAST(? AS JSON))
       ON DUPLICATE KEY UPDATE data = JSON_MERGE_PATCH(data, CAST(? AS JSON))`,
      [key, JSON.stringify(patch), JSON.stringify(patch)]
    );
  }
}
