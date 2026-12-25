import pg from "pg";
import { randomBytes } from "node:crypto";

export const pool = () => {
  const connectionString = process.env.DATABASE_URL || "";
  if (!globalThis.__muniyaPgPool || globalThis.__muniyaPgPoolUri !== connectionString) {
    if (globalThis.__muniyaPgPool) {
      globalThis.__muniyaPgPool.end().catch(() => {});
    }
    // Auto-enable SSL for remote hosts like Supabase / Neon (keep local Postgres plain)
    const isRemote = Boolean(connectionString) && !/localhost|127\.0\.0\.1/.test(connectionString);
    globalThis.__muniyaPgPoolUri = connectionString;
    globalThis.__muniyaPgPool = new pg.Pool({
      connectionString,
      ssl: isRemote ? { rejectUnauthorized: false } : undefined,
    });
  }
  return globalThis.__muniyaPgPool;
};

export const q = async (sql, args) => (await pool().query(sql, args)).rows;

export const newId = () => randomBytes(12).toString("hex");

export async function tx(work) {
  const c = await pool().connect();
  try {
    await c.query("BEGIN");
    const out = await work(c);
    await c.query(out?.error || out === false ? "ROLLBACK" : "COMMIT");
    return out;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}

export async function nextSeq(name, client = pool()) {
  const { rows } = await client.query(
    `INSERT INTO counters (name, seq) VALUES ($1, 1)
     ON CONFLICT (name) DO UPDATE SET seq = counters.seq + 1
     RETURNING seq`,
    [name]
  );
  return rows[0].seq;
}

export const init = () =>
  (globalThis.__muniyaPgReady ??= pool()
    .query(`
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
        units_per_pack int NOT NULL DEFAULT 1,
        unit_label varchar(20) NOT NULL DEFAULT 'Unit',
        allow_loose_sale boolean NOT NULL DEFAULT false,
        loose_units int NOT NULL DEFAULT 0,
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
        parent_id text NOT NULL DEFAULT '',
        hsn varchar(12) NOT NULL DEFAULT '3004',
        default_gst numeric(5,2) NOT NULL DEFAULT 12,
        default_schedule varchar(10) NOT NULL DEFAULT 'OTC',
        default_low_stock int NOT NULL DEFAULT 10,
        default_pack_unit varchar(60) NOT NULL DEFAULT '',
        default_country varchar(60) NOT NULL DEFAULT 'India',
        extra_hsn jsonb NOT NULL DEFAULT '[]'::jsonb,
        active boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      ALTER TABLE categories ADD COLUMN IF NOT EXISTS parent_id text NOT NULL DEFAULT '';
      ALTER TABLE categories ADD COLUMN IF NOT EXISTS hsn varchar(12) NOT NULL DEFAULT '3004';
      ALTER TABLE categories ADD COLUMN IF NOT EXISTS default_gst numeric(5,2) NOT NULL DEFAULT 12;
      ALTER TABLE categories ADD COLUMN IF NOT EXISTS default_schedule varchar(10) NOT NULL DEFAULT 'OTC';
      ALTER TABLE categories ADD COLUMN IF NOT EXISTS default_low_stock int NOT NULL DEFAULT 10;
      ALTER TABLE categories ADD COLUMN IF NOT EXISTS default_pack_unit varchar(60) NOT NULL DEFAULT '';
      ALTER TABLE categories ADD COLUMN IF NOT EXISTS default_country varchar(60) NOT NULL DEFAULT 'India';
      ALTER TABLE categories ADD COLUMN IF NOT EXISTS extra_hsn jsonb NOT NULL DEFAULT '[]'::jsonb;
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
    `)
    .catch((e) => {
      globalThis.__muniyaPgReady = null;
      throw e;
    }));
