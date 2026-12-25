import { randomBytes } from "node:crypto";
import { CATEGORIES } from "../lib/constants.js";

// Migration 002: Seed the 12 default medicine categories consistently across all 3 DBs.
export const id = "002_seed_default_categories";
export const name = "Seed default medicine categories (mongo, postgres, mysql)";

const newId = () => randomBytes(12).toString("hex");

export async function mongo(mongooseConn) {
  const col = mongooseConn.db.collection("categories");
  for (const name of CATEGORIES) {
    await col.updateOne(
      { name },
      { $setOnInsert: { name, description: "", active: true, createdAt: new Date(), updatedAt: new Date() } },
      { upsert: true }
    );
  }
}

export async function postgres(client) {
  for (const name of CATEGORIES) {
    await client.query(
      "INSERT INTO categories (id, name, description, active) VALUES ($1,$2,'',true) ON CONFLICT (name) DO NOTHING",
      [newId(), name]
    );
  }
}

export async function mysql(conn) {
  for (const name of CATEGORIES) {
    await conn.execute(
      "INSERT IGNORE INTO categories (id, name, description, active) VALUES (?,?, '', 1)",
      [newId(), name]
    );
  }
}
