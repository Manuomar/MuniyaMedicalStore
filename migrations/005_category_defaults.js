// Migration 005: Add parent/tree and default HSN, GST%, schedule, low-stock, pack, and country
// preset fields to `categories` across MongoDB, PostgreSQL, and MySQL so products & purchase bills
// auto-fill HSN/tax/defaults automatically.
export const id = "005_category_defaults";
export const name = "Add category tree & default HSN/GST/schedule presets (mongo, postgres, mysql)";

const PRESETS = {
  Medicines: { hsn: "3004", gst: 12, schedule: "OTC", lowStock: 10 },
  "OTC & Pain Relief": { hsn: "3004", gst: 12, schedule: "OTC", lowStock: 15 },
  "Vitamins & Wellness": { hsn: "2106", gst: 18, schedule: "OTC", lowStock: 10 },
  "Cold, Cough & Fever": { hsn: "3004", gst: 12, schedule: "OTC", lowStock: 15 },
  "Digestive Care": { hsn: "3004", gst: 12, schedule: "OTC", lowStock: 10 },
  "Diabetic Care": { hsn: "3004", gst: 5, schedule: "H", lowStock: 10 },
  "Heart & BP Care": { hsn: "3004", gst: 5, schedule: "H", lowStock: 10 },
  Antibiotics: { hsn: "3004", gst: 12, schedule: "H", lowStock: 10 },
  "Skin & Personal Care": { hsn: "3304", gst: 18, schedule: "OTC", lowStock: 10 },
  "Baby & Mother Care": { hsn: "1901", gst: 12, schedule: "OTC", lowStock: 10 },
  "Ayurveda & Herbal": { hsn: "3004", gst: 5, schedule: "OTC", lowStock: 10 },
  "First Aid & Devices": { hsn: "3005", gst: 12, schedule: "OTC", lowStock: 10 },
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
  await col.updateMany(
    { parentId: { $exists: false } },
    {
      $set: {
        parentId: "",
        hsn: "3004",
        defaultGst: 12,
        defaultSchedule: "OTC",
        defaultLowStock: 10,
        defaultPackUnit: "",
        defaultCountry: "India",
      },
    }
  );
  for (const [catName, p] of Object.entries(PRESETS)) {
    await col.updateOne(
      { name: catName },
      {
        $set: {
          hsn: p.hsn,
          defaultGst: p.gst,
          defaultSchedule: p.schedule,
          defaultLowStock: p.lowStock,
        },
      }
    );
  }
}

export async function postgres(client) {
  await client.query(`
    ALTER TABLE categories ADD COLUMN IF NOT EXISTS parent_id text NOT NULL DEFAULT '';
    ALTER TABLE categories ADD COLUMN IF NOT EXISTS hsn varchar(12) NOT NULL DEFAULT '3004';
    ALTER TABLE categories ADD COLUMN IF NOT EXISTS default_gst numeric(5,2) NOT NULL DEFAULT 12;
    ALTER TABLE categories ADD COLUMN IF NOT EXISTS default_schedule varchar(10) NOT NULL DEFAULT 'OTC';
    ALTER TABLE categories ADD COLUMN IF NOT EXISTS default_low_stock int NOT NULL DEFAULT 10;
    ALTER TABLE categories ADD COLUMN IF NOT EXISTS default_pack_unit varchar(60) NOT NULL DEFAULT '';
    ALTER TABLE categories ADD COLUMN IF NOT EXISTS default_country varchar(60) NOT NULL DEFAULT 'India';
  `);
  for (const [catName, p] of Object.entries(PRESETS)) {
    await client.query(
      `UPDATE categories SET hsn=$2, default_gst=$3, default_schedule=$4, default_low_stock=$5 WHERE name=$1`,
      [catName, p.hsn, p.gst, p.schedule, p.lowStock]
    );
  }
}

export async function mysql(conn) {
  await mysqlAddCol(conn, "parent_id", "VARCHAR(64) NOT NULL DEFAULT ''");
  await mysqlAddCol(conn, "hsn", "VARCHAR(12) NOT NULL DEFAULT '3004'");
  await mysqlAddCol(conn, "default_gst", "DECIMAL(5,2) NOT NULL DEFAULT 12");
  await mysqlAddCol(conn, "default_schedule", "VARCHAR(10) NOT NULL DEFAULT 'OTC'");
  await mysqlAddCol(conn, "default_low_stock", "INT NOT NULL DEFAULT 10");
  await mysqlAddCol(conn, "default_pack_unit", "VARCHAR(60) NOT NULL DEFAULT ''");
  await mysqlAddCol(conn, "default_country", "VARCHAR(60) NOT NULL DEFAULT 'India'");

  for (const [catName, p] of Object.entries(PRESETS)) {
    await conn.execute(
      `UPDATE categories SET hsn=?, default_gst=?, default_schedule=?, default_low_stock=? WHERE name=?`,
      [p.hsn, p.gst, p.schedule, p.lowStock, catName]
    );
  }
}
