// Migration 006: Add `extra_hsn` / `extraHsn` JSON array on `categories` across MongoDB,
// PostgreSQL, and MySQL so a single category (e.g. Baby Care, First Aid, Diabetic Care) can store
// multiple valid HSN + GST% codes while keeping one Primary Default.
export const id = "006_category_extra_hsn";
export const name = "Add multiple HSN codes per category (extra_hsn across mongo, postgres, mysql)";

const EXTRA_HSN_PRESETS = {
  "Baby & Mother Care": [
    { code: "9619", gst: 12, label: "Baby Diapers" },
    { code: "3304", gst: 18, label: "Baby Lotion / Oil" },
  ],
  "First Aid & Devices": [
    { code: "9018", gst: 12, label: "BP Monitor / Glucometer" },
    { code: "3808", gst: 18, label: "Antiseptic Liquid" },
  ],
  "Diabetic Care": [
    { code: "3002", gst: 5, label: "Insulin" },
    { code: "3822", gst: 12, label: "Test Strips" },
  ],
  "Skin & Personal Care": [
    { code: "3004", gst: 12, label: "Medicated Ointments" },
    { code: "3401", gst: 18, label: "Medicated Soap / Wash" },
  ],
};

async function mysqlAddCol(conn, col, def) {
  const [rows] = await conn.execute(
    `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'categories' AND COLUMN_NAME = ?`,
    [col]
  );
  if (Number(rows[0]?.cnt || 0) === 0) {
    await conn.execute(`ALTER TABLE categories ADD COLUMN ${col} ${def}`);
  }
}

export async function mongo(mongooseConn) {
  const col = mongooseConn.db.collection("categories");
  await col.updateMany({ extraHsn: { $exists: false } }, { $set: { extraHsn: [] } });
  for (const [catName, list] of Object.entries(EXTRA_HSN_PRESETS)) {
    await col.updateOne({ name: catName }, { $set: { extraHsn: list } });
  }
}

export async function postgres(client) {
  await client.query(
    `ALTER TABLE categories ADD COLUMN IF NOT EXISTS extra_hsn jsonb NOT NULL DEFAULT '[]'::jsonb;`
  );
  for (const [catName, list] of Object.entries(EXTRA_HSN_PRESETS)) {
    await client.query(`UPDATE categories SET extra_hsn=$2::jsonb WHERE name=$1`, [
      catName,
      JSON.stringify(list),
    ]);
  }
}

export async function mysql(conn) {
  await mysqlAddCol(conn, "extra_hsn", "JSON NULL");
  await conn.execute("UPDATE categories SET extra_hsn = '[]' WHERE extra_hsn IS NULL");
  for (const [catName, list] of Object.entries(EXTRA_HSN_PRESETS)) {
    await conn.execute("UPDATE categories SET extra_hsn=? WHERE name=?", [
      JSON.stringify(list),
      catName,
    ]);
  }
}
