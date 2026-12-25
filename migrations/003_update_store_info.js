// Migration 003: Update real Muniya Medical Store contact & address across all 3 DBs.
export const id = "003_update_store_info";
export const name = "Set real Muniya Medical Store address & mobile (mongo, postgres, mysql)";

const PERSONAL_PATCH = {
  storeName: "Muniya Medical Store",
  phone: "+91 70844 33206",
  whatsapp: "917084433206",
  address: "Pailani Bus Stop, Bharuwa Sumerpur",
  cityStatePin: "Bharuwa Sumerpur, Uttar Pradesh",
};

const GRIEVANCE_PATCH = {
  grievancePhone: "+91 70844 33206",
};

export async function mongo(mongooseConn) {
  const col = mongooseConn.db.collection("settings");
  await col.updateOne({ _key: "personal" }, { $set: PERSONAL_PATCH }, { upsert: true });
  await col.updateOne({ _key: "grievance" }, { $set: GRIEVANCE_PATCH }, { upsert: true });
}

export async function postgres(client) {
  await client.query(
    `INSERT INTO store_settings (key, data) VALUES ('personal', $1::jsonb)
     ON CONFLICT (key) DO UPDATE SET data = store_settings.data || $1::jsonb`,
    [JSON.stringify(PERSONAL_PATCH)]
  );
  await client.query(
    `INSERT INTO store_settings (key, data) VALUES ('grievance', $1::jsonb)
     ON CONFLICT (key) DO UPDATE SET data = store_settings.data || $1::jsonb`,
    [JSON.stringify(GRIEVANCE_PATCH)]
  );
}

export async function mysql(conn) {
  await conn.execute(
    `INSERT INTO store_settings (skey, data) VALUES ('personal', CAST(? AS JSON))
     ON DUPLICATE KEY UPDATE data = JSON_MERGE_PATCH(data, CAST(? AS JSON))`,
    [JSON.stringify(PERSONAL_PATCH), JSON.stringify(PERSONAL_PATCH)]
  );
  await conn.execute(
    `INSERT INTO store_settings (skey, data) VALUES ('grievance', CAST(? AS JSON))
     ON DUPLICATE KEY UPDATE data = JSON_MERGE_PATCH(data, CAST(? AS JSON))`,
    [JSON.stringify(GRIEVANCE_PATCH), JSON.stringify(GRIEVANCE_PATCH)]
  );
}
