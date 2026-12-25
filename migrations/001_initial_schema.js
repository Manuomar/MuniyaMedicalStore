// Migration 001: Baseline schema (13 collections/tables) across MongoDB, PostgreSQL, and MySQL.
// Keep this idempotent so running on an already-initialized database is completely safe.

export const id = "001_initial_schema";
export const name = "Baseline 13-table schema & indexes (mongo, postgres, mysql)";

export async function mongo(mongooseConn) {
  const db = mongooseConn.db;
  const collections = [
    "products",
    "orders",
    "h1entries",
    "settings",
    "grievances",
    "rxinquiries",
    "auditlogs",
    "counters",
    "otps",
    "users",
    "agents",
    "categories",
    "purchasebills",
  ];
  const existing = new Set((await db.listCollections().toArray()).map((c) => c.name));
  for (const col of collections) {
    if (!existing.has(col)) await db.createCollection(col);
  }
  await db.collection("orders").createIndex({ email: 1 });
  await db.collection("orders").createIndex({ invoiceNo: 1 });
  await db.collection("users").createIndex({ email: 1 }, { unique: true });
  await db.collection("settings").createIndex({ _key: 1 }, { unique: true });
  await db.collection("categories").createIndex({ name: 1 }, { unique: true });
  await db.collection("purchasebills").createIndex({ billNo: 1 });
}

export async function postgres(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS products (
      id text PRIMARY KEY,
      name varchar(120) NOT NULL,
      generic_name varchar(160) NOT NULL DEFAULT '',
      category varchar(60) NOT NULL DEFAULT 'Medicines',
      manufacturer varchar(120) NOT NULL DEFAULT '',
      pack_size varchar(60) NOT NULL DEFAULT '',
      country_of_origin varchar(60) NOT NULL DEFAULT 'India',
      mrp numeric(10,2) NOT NULL DEFAULT 0 CHECK (mrp >= 0),
      price numeric(10,2) NOT NULL CHECK (price >= 0),
      ptr numeric(10,2),
      ptc numeric(10,2),
      gst_rate numeric(5,2) NOT NULL DEFAULT 12,
      hsn varchar(12) NOT NULL DEFAULT '3004',
      gtin varchar(32) NOT NULL DEFAULT '',
      stock int NOT NULL CHECK (stock >= 0),
      low_stock_at int NOT NULL DEFAULT 10,
      batch_no varchar(40) NOT NULL DEFAULT '',
      expiry_date varchar(10) NOT NULL DEFAULT '',
      schedule text NOT NULL DEFAULT 'OTC' CHECK (schedule IN ('OTC','H','H1','X')),
      rx boolean NOT NULL DEFAULT false,
      storage_info varchar(240) NOT NULL DEFAULT '',
      image_url varchar(500) NOT NULL DEFAULT '',
      agent_id text NOT NULL DEFAULT '',
      agent_name varchar(120) NOT NULL DEFAULT '',
      purchase_price numeric(10,2),
      active boolean NOT NULL DEFAULT true,
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE products ALTER COLUMN gst_rate TYPE numeric(5,2);
    CREATE TABLE IF NOT EXISTS orders (
      id text PRIMARY KEY,
      invoice_no text,
      email text NOT NULL,
      name text,
      phone text,
      address text,
      items jsonb NOT NULL,
      subtotal numeric(12,2) NOT NULL DEFAULT 0,
      discount numeric(12,2) NOT NULL DEFAULT 0,
      gst_amount numeric(12,2) NOT NULL DEFAULT 0,
      delivery_fee numeric(12,2) NOT NULL DEFAULT 0,
      total numeric(12,2) NOT NULL,
      source text NOT NULL DEFAULT 'ONLINE',
      payment_method text NOT NULL DEFAULT 'COD',
      payment_status text NOT NULL DEFAULT 'Pending',
      payment_ref text NOT NULL DEFAULT '',
      cash_received numeric(12,2) NOT NULL DEFAULT 0,
      change_returned numeric(12,2) NOT NULL DEFAULT 0,
      rx_required boolean NOT NULL DEFAULT false,
      rx_id text,
      rx_type text,
      rx_status text NOT NULL DEFAULT 'Not Required',
      rx_note text NOT NULL DEFAULT '',
      rx_verified_by text NOT NULL DEFAULT '',
      rx_verified_at timestamptz,
      prescriber_name text NOT NULL DEFAULT '',
      prescriber_address text NOT NULL DEFAULT '',
      tracking_note text NOT NULL DEFAULT '',
      tracking_history jsonb NOT NULL DEFAULT '[]'::jsonb,
      consent_at timestamptz NOT NULL DEFAULT now(),
      consent_version text NOT NULL DEFAULT '2026-12-v1',
      created_at timestamptz NOT NULL DEFAULT now(),
      status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Awaiting Rx','Processing','Out for Delivery','Delivered','Cancelled'))
    );
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount numeric(12,2) NOT NULL DEFAULT 0;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'Pending';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_ref text NOT NULL DEFAULT '';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS cash_received numeric(12,2) NOT NULL DEFAULT 0;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS change_returned numeric(12,2) NOT NULL DEFAULT 0;
    CREATE INDEX IF NOT EXISTS orders_email ON orders (email);
    CREATE TABLE IF NOT EXISTS h1_register (
      id text PRIMARY KEY,
      serial_no int NOT NULL,
      order_id text NOT NULL,
      pid text NOT NULL DEFAULT '',
      invoice_no text NOT NULL DEFAULT '',
      supply_date timestamptz NOT NULL DEFAULT now(),
      prescriber_name text NOT NULL DEFAULT '',
      prescriber_address text NOT NULL DEFAULT '',
      patient_name text NOT NULL DEFAULT '',
      patient_address text NOT NULL DEFAULT '',
      medicine_name text NOT NULL,
      batch_no text NOT NULL DEFAULT '',
      expiry_date text NOT NULL DEFAULT '',
      qty int NOT NULL,
      verified_by text NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS store_settings (
      key text PRIMARY KEY,
      data jsonb NOT NULL,
      stock_last_updated_at timestamptz
    );
    CREATE TABLE IF NOT EXISTS grievances (
      id text PRIMARY KEY,
      ticket_no text UNIQUE,
      name text,
      email text,
      phone text,
      order_id text,
      category text,
      message text,
      status text NOT NULL DEFAULT 'Open',
      admin_note text NOT NULL DEFAULT '',
      consent_at timestamptz,
      consent_version text,
      acknowledged_at timestamptz,
      resolved_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS rx_inquiries (
      id text PRIMARY KEY,
      ticket_no text UNIQUE,
      email text,
      name text,
      phone text,
      notes text,
      rx_id text,
      rx_type text,
      status text NOT NULL DEFAULT 'New',
      admin_note text NOT NULL DEFAULT '',
      consent_at timestamptz,
      consent_version text,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS audit_logs (
      id text PRIMARY KEY,
      actor text,
      action text,
      target text,
      details text,
      ip text,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS counters (name text PRIMARY KEY, seq int NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS otps (email text PRIMARY KEY, hash text, tries int, sent_at timestamptz, expire_at timestamptz);
    CREATE TABLE IF NOT EXISTS users (
      id text PRIMARY KEY,
      name varchar(80) NOT NULL,
      email varchar(160) UNIQUE NOT NULL,
      phone varchar(15) NOT NULL DEFAULT '',
      address varchar(320) NOT NULL DEFAULT '',
      password_hash text NOT NULL DEFAULT '',
      consent_at timestamptz NOT NULL DEFAULT now(),
      consent_version text NOT NULL DEFAULT '2026-12-v1',
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS agents (
      id text PRIMARY KEY,
      name varchar(100) NOT NULL,
      company varchar(120) NOT NULL DEFAULT '',
      phone varchar(20) NOT NULL DEFAULT '',
      email varchar(120) NOT NULL DEFAULT '',
      gstin varchar(20) NOT NULL DEFAULT '',
      drug_license_no varchar(60) NOT NULL DEFAULT '',
      address varchar(260) NOT NULL DEFAULT '',
      notes varchar(400) NOT NULL DEFAULT '',
      active boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS categories (
      id text PRIMARY KEY,
      name varchar(60) UNIQUE NOT NULL,
      description varchar(180) NOT NULL DEFAULT '',
      active boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS purchase_bills (
      id text PRIMARY KEY,
      bill_no varchar(60) NOT NULL,
      bill_date varchar(20) NOT NULL,
      agent_id text NOT NULL DEFAULT '',
      agent_name varchar(140) NOT NULL DEFAULT '',
      items jsonb NOT NULL DEFAULT '[]'::jsonb,
      subtotal numeric(12,2) NOT NULL DEFAULT 0,
      gst_amount numeric(12,2) NOT NULL DEFAULT 0,
      discount numeric(12,2) NOT NULL DEFAULT 0,
      total numeric(12,2) NOT NULL DEFAULT 0,
      paid_amount numeric(12,2) NOT NULL DEFAULT 0,
      payment_status text NOT NULL DEFAULT 'Pending',
      payment_method text NOT NULL DEFAULT 'Credit',
      notes varchar(400) NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now()
    );
  `);
}

export async function mysql(conn) {
  await conn.query(`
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
  `);
}
