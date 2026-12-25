import mysql from "mysql2/promise";
import { randomBytes } from "node:crypto";

export const pool = () => {
  const uri = process.env.MYSQL_URL || process.env.DATABASE_URL || "";
  if (!globalThis.__muniyaMysqlPool || globalThis.__muniyaMysqlPoolUri !== uri) {
    if (globalThis.__muniyaMysqlPool) {
      globalThis.__muniyaMysqlPool.end().catch(() => {});
    }
    const isRemote = Boolean(uri) && !/localhost|127\.0\.0\.1/.test(uri);
    globalThis.__muniyaMysqlPoolUri = uri;
    globalThis.__muniyaMysqlPool = mysql.createPool({
      uri,
      waitForConnections: true,
      connectionLimit: 10,
      ssl: isRemote ? { minVersion: "TLSv1.2", rejectUnauthorized: false } : undefined,
      multipleStatements: false,
    });
  }
  return globalThis.__muniyaMysqlPool;
};

export const q = async (sql, args = []) => {
  const [rows] = await pool().execute(sql, args);
  return rows;
};

export const parseJson = (val, fallback) => {
  if (val === null || val === undefined) return fallback;
  if (typeof val === "object") return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
};

export const newId = () => randomBytes(12).toString("hex");

export async function tx(work) {
  const c = await pool().getConnection();
  try {
    await c.beginTransaction();
    const out = await work(c);
    if (out?.error || out === false) await c.rollback();
    else await c.commit();
    return out;
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.release();
  }
}

export async function nextSeq(name, client = pool()) {
  await client.execute(
    `INSERT INTO counters (name, seq) VALUES (?, 1)
     ON DUPLICATE KEY UPDATE seq = LAST_INSERT_ID(seq + 1)`,
    [name]
  );
  const [rows] = await client.execute("SELECT seq FROM counters WHERE name=?", [name]);
  return Number(rows[0].seq);
}

const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    generic_name VARCHAR(160) NOT NULL DEFAULT '',
    category VARCHAR(60) NOT NULL DEFAULT 'Medicines',
    manufacturer VARCHAR(120) NOT NULL DEFAULT '',
    pack_size VARCHAR(60) NOT NULL DEFAULT '',
    country_of_origin VARCHAR(60) NOT NULL DEFAULT 'India',
    mrp DECIMAL(10,2) NOT NULL DEFAULT 0,
    price DECIMAL(10,2) NOT NULL DEFAULT 0,
    ptr DECIMAL(10,2) NULL,
    ptc DECIMAL(10,2) NULL,
    gst_rate DECIMAL(5,2) NOT NULL DEFAULT 12,
    hsn VARCHAR(12) NOT NULL DEFAULT '3004',
    gtin VARCHAR(32) NOT NULL DEFAULT '',
    stock INT NOT NULL DEFAULT 0,
    low_stock_at INT NOT NULL DEFAULT 10,
    units_per_pack INT NOT NULL DEFAULT 1,
    unit_label VARCHAR(20) NOT NULL DEFAULT 'Unit',
    allow_loose_sale TINYINT(1) NOT NULL DEFAULT 0,
    loose_units INT NOT NULL DEFAULT 0,
    batch_no VARCHAR(40) NOT NULL DEFAULT '',
    expiry_date VARCHAR(10) NOT NULL DEFAULT '',
    schedule VARCHAR(10) NOT NULL DEFAULT 'OTC',
    rx TINYINT(1) NOT NULL DEFAULT 0,
    storage_info VARCHAR(240) NOT NULL DEFAULT '',
    image_url VARCHAR(500) NOT NULL DEFAULT '',
    agent_id VARCHAR(64) NOT NULL DEFAULT '',
    agent_name VARCHAR(120) NOT NULL DEFAULT '',
    purchase_price DECIMAL(10,2) NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS orders (
    id VARCHAR(64) PRIMARY KEY,
    invoice_no VARCHAR(60) NULL,
    email VARCHAR(160) NOT NULL,
    name VARCHAR(120) NULL,
    phone VARCHAR(30) NULL,
    address VARCHAR(400) NULL,
    items JSON NOT NULL,
    subtotal DECIMAL(12,2) NOT NULL DEFAULT 0,
    discount DECIMAL(12,2) NOT NULL DEFAULT 0,
    gst_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    delivery_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    total DECIMAL(12,2) NOT NULL DEFAULT 0,
    source VARCHAR(20) NOT NULL DEFAULT 'ONLINE',
    payment_method VARCHAR(30) NOT NULL DEFAULT 'COD',
    payment_status VARCHAR(20) NOT NULL DEFAULT 'Pending',
    payment_ref VARCHAR(100) NOT NULL DEFAULT '',
    cash_received DECIMAL(12,2) NOT NULL DEFAULT 0,
    change_returned DECIMAL(12,2) NOT NULL DEFAULT 0,
    rx_required TINYINT(1) NOT NULL DEFAULT 0,
    rx_id VARCHAR(200) NULL,
    rx_type VARCHAR(80) NULL,
    rx_status VARCHAR(30) NOT NULL DEFAULT 'Not Required',
    rx_note VARCHAR(400) NOT NULL DEFAULT '',
    rx_verified_by VARCHAR(120) NOT NULL DEFAULT '',
    rx_verified_at DATETIME NULL,
    prescriber_name VARCHAR(120) NOT NULL DEFAULT '',
    prescriber_address VARCHAR(260) NOT NULL DEFAULT '',
    tracking_note VARCHAR(320) NOT NULL DEFAULT '',
    tracking_history JSON NOT NULL,
    consent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    consent_version VARCHAR(30) NOT NULL DEFAULT '2026-12-v1',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(30) NOT NULL DEFAULT 'Pending',
    INDEX idx_orders_email (email),
    INDEX idx_orders_inv (invoice_no)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS h1_register (
    id VARCHAR(64) PRIMARY KEY,
    serial_no INT NOT NULL,
    order_id VARCHAR(64) NOT NULL,
    pid VARCHAR(64) NOT NULL DEFAULT '',
    invoice_no VARCHAR(60) NOT NULL DEFAULT '',
    supply_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    prescriber_name VARCHAR(140) NOT NULL DEFAULT '',
    prescriber_address VARCHAR(260) NOT NULL DEFAULT '',
    patient_name VARCHAR(140) NOT NULL DEFAULT '',
    patient_address VARCHAR(260) NOT NULL DEFAULT '',
    medicine_name VARCHAR(140) NOT NULL,
    batch_no VARCHAR(40) NOT NULL DEFAULT '',
    expiry_date VARCHAR(10) NOT NULL DEFAULT '',
    qty INT NOT NULL,
    verified_by VARCHAR(120) NOT NULL DEFAULT ''
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS store_settings (
    skey VARCHAR(40) PRIMARY KEY,
    data JSON NOT NULL,
    stock_last_updated_at DATETIME NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS grievances (
    id VARCHAR(64) PRIMARY KEY,
    ticket_no VARCHAR(40) UNIQUE,
    name VARCHAR(100),
    email VARCHAR(160),
    phone VARCHAR(30),
    order_id VARCHAR(60),
    category VARCHAR(100),
    message TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'Open',
    admin_note TEXT,
    consent_at DATETIME NULL,
    consent_version VARCHAR(30) NULL,
    acknowledged_at DATETIME NULL,
    resolved_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS rx_inquiries (
    id VARCHAR(64) PRIMARY KEY,
    ticket_no VARCHAR(40) UNIQUE,
    email VARCHAR(160),
    name VARCHAR(100),
    phone VARCHAR(30),
    notes TEXT,
    rx_id VARCHAR(200) NULL,
    rx_type VARCHAR(80) NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'New',
    admin_note TEXT,
    consent_at DATETIME NULL,
    consent_version VARCHAR(30) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS audit_logs (
    id VARCHAR(64) PRIMARY KEY,
    actor VARCHAR(120),
    action VARCHAR(80),
    target VARCHAR(160),
    details VARCHAR(400),
    ip VARCHAR(64),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS counters (
    name VARCHAR(80) PRIMARY KEY,
    seq INT NOT NULL DEFAULT 0
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS otps (
    email VARCHAR(160) PRIMARY KEY,
    hash VARCHAR(200),
    tries INT NOT NULL DEFAULT 0,
    sent_at DATETIME,
    expire_at DATETIME
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    email VARCHAR(160) UNIQUE NOT NULL,
    phone VARCHAR(15) NOT NULL DEFAULT '',
    address VARCHAR(320) NOT NULL DEFAULT '',
    password_hash VARCHAR(255) NOT NULL DEFAULT '',
    consent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    consent_version VARCHAR(30) NOT NULL DEFAULT '2026-12-v1',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS agents (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    company VARCHAR(120) NOT NULL DEFAULT '',
    phone VARCHAR(20) NOT NULL DEFAULT '',
    email VARCHAR(120) NOT NULL DEFAULT '',
    gstin VARCHAR(20) NOT NULL DEFAULT '',
    drug_license_no VARCHAR(60) NOT NULL DEFAULT '',
    address VARCHAR(260) NOT NULL DEFAULT '',
    notes VARCHAR(400) NOT NULL DEFAULT '',
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS categories (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(60) UNIQUE NOT NULL,
    description VARCHAR(180) NOT NULL DEFAULT '',
    parent_id VARCHAR(64) NOT NULL DEFAULT '',
    hsn VARCHAR(12) NOT NULL DEFAULT '3004',
    default_gst DECIMAL(5,2) NOT NULL DEFAULT 12,
    default_schedule VARCHAR(10) NOT NULL DEFAULT 'OTC',
    default_low_stock INT NOT NULL DEFAULT 10,
    default_pack_unit VARCHAR(60) NOT NULL DEFAULT '',
    default_country VARCHAR(60) NOT NULL DEFAULT 'India',
    extra_hsn JSON NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  CREATE TABLE IF NOT EXISTS purchase_bills (
    id VARCHAR(64) PRIMARY KEY,
    bill_no VARCHAR(60) NOT NULL,
    bill_date VARCHAR(20) NOT NULL,
    agent_id VARCHAR(64) NOT NULL DEFAULT '',
    agent_name VARCHAR(140) NOT NULL DEFAULT '',
    items JSON NOT NULL,
    subtotal DECIMAL(12,2) NOT NULL DEFAULT 0,
    gst_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    discount DECIMAL(12,2) NOT NULL DEFAULT 0,
    total DECIMAL(12,2) NOT NULL DEFAULT 0,
    paid_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    payment_status VARCHAR(20) NOT NULL DEFAULT 'Pending',
    payment_method VARCHAR(30) NOT NULL DEFAULT 'Credit',
    notes VARCHAR(400) NOT NULL DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
`;

export const init = () =>
  (globalThis.__muniyaMysqlReady ??= (async () => {
    const uri = process.env.MYSQL_URL || process.env.DATABASE_URL || "";
    const isRemote = Boolean(uri) && !/localhost|127\.0\.0\.1/.test(uri);
    const conn = await mysql.createConnection({
      uri,
      ssl: isRemote ? { minVersion: "TLSv1.2", rejectUnauthorized: false } : undefined,
      multipleStatements: true,
    });
    try {
      await conn.query(SCHEMA_SQL);
    } finally {
      await conn.end();
    }
  })().catch((e) => {
    globalThis.__muniyaMysqlReady = null;
    throw e;
  }));
