// Migration 007: Support selling BOTH full strips/packs AND loose individual tablets/units
// across MongoDB, PostgreSQL, and MySQL using exact integer math (`stock` sealed packs +
// `loose_units` opened units from a cut strip — zero floating-point rounding drift).
export const id = "007_loose_unit_selling";
export const name = "Add loose tablet/unit selling fields on products (mongo, postgres, mysql)";

async function mysqlAddCol(conn, col, def) {
  const [rows] = await conn.execute(
    `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND COLUMN_NAME = ?`,
    [col]
  );
  if (Number(rows[0]?.cnt || 0) === 0) {
    await conn.execute(`ALTER TABLE products ADD COLUMN ${col} ${def}`);
  }
}

export async function mongo(mongooseConn) {
  const col = mongooseConn.db.collection("products");
  await col.updateMany(
    { unitsPerPack: { $exists: false } },
    {
      $set: {
        unitsPerPack: 1,
        unitLabel: "Unit",
        allowLooseSale: false,
        looseUnits: 0,
      },
    }
  );
}

export async function postgres(client) {
  await client.query(`
    ALTER TABLE products ADD COLUMN IF NOT EXISTS units_per_pack int NOT NULL DEFAULT 1;
    ALTER TABLE products ADD COLUMN IF NOT EXISTS unit_label varchar(20) NOT NULL DEFAULT 'Unit';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS allow_loose_sale boolean NOT NULL DEFAULT false;
    ALTER TABLE products ADD COLUMN IF NOT EXISTS loose_units int NOT NULL DEFAULT 0;
  `);
}

export async function mysql(conn) {
  await mysqlAddCol(conn, "units_per_pack", "INT NOT NULL DEFAULT 1");
  await mysqlAddCol(conn, "unit_label", "VARCHAR(20) NOT NULL DEFAULT 'Unit'");
  await mysqlAddCol(conn, "allow_loose_sale", "TINYINT(1) NOT NULL DEFAULT 0");
  await mysqlAddCol(conn, "loose_units", "INT NOT NULL DEFAULT 0");
}
