import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import pg from "pg";
import mysql from "mysql2/promise";
import { MIGRATIONS } from "../migrations/index.js";

// Load .env.local if present (without overriding already-set shell env vars)
const envPath = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i > 0) {
      const k = t.slice(0, i).trim();
      const v = t.slice(i + 1).trim();
      if (!(k in process.env)) process.env[k] = v;
    }
  }
}

const args = process.argv.slice(2);
const statusOnly = args.includes("--status");
const runAll = args.includes("--all");
const dbFlag = args.find((a) => a.startsWith("--db="))?.slice(5)?.toLowerCase();

const targets = runAll
  ? ["mongo", "postgres", "mysql"]
  : [dbFlag || (process.env.DB_TYPE || "mongo").toLowerCase()];

async function migrateMongo() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set.");
  await mongoose.connect(uri, { bufferCommands: false, serverSelectionTimeoutMS: 5000 });
  const conn = mongoose.connection;
  try {
    const tracker = conn.db.collection("schema_migrations");
    const applied = new Set((await tracker.find().toArray()).map((d) => d.id));
    for (const m of MIGRATIONS) {
      if (applied.has(m.id)) {
        console.log(`  [mongo]    SKIP  ${m.id} — ${m.name}`);
        continue;
      }
      if (statusOnly) {
        console.log(`  [mongo]    PEND  ${m.id} — ${m.name}`);
        continue;
      }
      await m.mongo(conn);
      await tracker.insertOne({ id: m.id, name: m.name, appliedAt: new Date() });
      console.log(`  [mongo]    DONE  ${m.id} — ${m.name}`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

async function migratePostgres() {
  const uri = process.env.DATABASE_URL;
  if (!uri) throw new Error("DATABASE_URL is not set.");
  const isRemote = !/localhost|127\.0\.0\.1/.test(uri);
  const pool = new pg.Pool({
    connectionString: uri,
    ssl: isRemote ? { minVersion: "TLSv1.2", rejectUnauthorized: false } : undefined,
    connectionTimeoutMillis: 5000,
  });
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id text PRIMARY KEY,
        name text NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT now()
      );
    `);
    const { rows } = await client.query("SELECT id FROM schema_migrations");
    const applied = new Set(rows.map((r) => r.id));
    for (const m of MIGRATIONS) {
      if (applied.has(m.id)) {
        console.log(`  [postgres] SKIP  ${m.id} — ${m.name}`);
        continue;
      }
      if (statusOnly) {
        console.log(`  [postgres] PEND  ${m.id} — ${m.name}`);
        continue;
      }
      await client.query("BEGIN");
      try {
        await m.postgres(client);
        await client.query("INSERT INTO schema_migrations (id, name) VALUES ($1, $2)", [m.id, m.name]);
        await client.query("COMMIT");
        console.log(`  [postgres] DONE  ${m.id} — ${m.name}`);
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      }
    }
  } finally {
    client.release();
    await pool.end();
  }
}

async function migrateMysql() {
  const uri = process.env.MYSQL_URL || process.env.DATABASE_URL;
  if (!uri || !uri.startsWith("mysql")) throw new Error("MYSQL_URL is not set.");
  const isRemote = !/localhost|127\.0\.0\.1/.test(uri);
  const conn = await mysql.createConnection({
    uri,
    ssl: isRemote ? { minVersion: "TLSv1.2", rejectUnauthorized: false } : undefined,
    multipleStatements: true,
    connectTimeout: 5000,
  });
  try {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id VARCHAR(100) PRIMARY KEY,
        name VARCHAR(240) NOT NULL,
        applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    const [rows] = await conn.query("SELECT id FROM schema_migrations");
    const applied = new Set(rows.map((r) => r.id));
    for (const m of MIGRATIONS) {
      if (applied.has(m.id)) {
        console.log(`  [mysql]    SKIP  ${m.id} — ${m.name}`);
        continue;
      }
      if (statusOnly) {
        console.log(`  [mysql]    PEND  ${m.id} — ${m.name}`);
        continue;
      }
      await m.mysql(conn);
      await conn.execute("INSERT INTO schema_migrations (id, name) VALUES (?, ?)", [m.id, m.name]);
      console.log(`  [mysql]    DONE  ${m.id} — ${m.name}`);
    }
  } finally {
    await conn.end();
  }
}

const runners = { mongo: migrateMongo, postgres: migratePostgres, mysql: migrateMysql };

let failed = false;
for (const target of targets) {
  const fn = runners[target];
  if (!fn) {
    console.error(`Unknown DB target "${target}". Use mongo, postgres, or mysql.`);
    failed = true;
    continue;
  }
  console.log(`\n==> Migrations for [${target}]${statusOnly ? " (status)" : ""}:`);
  try {
    await fn();
  } catch (err) {
    console.error(`  [${target}] ERROR: ${err.code ? err.code + " " : ""}${err.message}`);
    failed = true;
  }
}

if (failed && !runAll) process.exit(1);
