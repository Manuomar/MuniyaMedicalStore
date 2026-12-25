import { newId, q } from "./connection";
import { markStockVerified } from "./settings";

const mapProduct = (r) => ({
  _id: r.id,
  name: r.name,
  genericName: r.generic_name,
  category: r.category,
  manufacturer: r.manufacturer,
  packSize: r.pack_size,
  countryOfOrigin: r.country_of_origin,
  mrp: Number(r.mrp),
  price: Number(r.price),
  ptr: r.ptr === null ? null : Number(r.ptr),
  ptc: r.ptc === null ? null : Number(r.ptc),
  gstRate: Number(r.gst_rate),
  hsn: r.hsn,
  gtin: r.gtin,
  stock: Number(r.stock),
  lowStockAt: Number(r.low_stock_at),
  unitsPerPack: Number(r.units_per_pack || 1),
  unitLabel: r.unit_label || "Unit",
  allowLooseSale: Boolean(r.allow_loose_sale),
  looseUnits: Number(r.loose_units || 0),
  batchNo: r.batch_no,
  expiryDate: r.expiry_date,
  schedule: r.schedule,
  rx: r.schedule !== "OTC",
  storageInfo: r.storage_info,
  imageUrl: r.image_url,
  agentId: r.agent_id || "",
  agentName: r.agent_name || "",
  purchasePrice:
    r.purchase_price === null || r.purchase_price === undefined
      ? null
      : Number(r.purchase_price),
  active: Boolean(r.active),
  updatedAt: r.updated_at,
});

export async function listProducts({ includeInactive = false } = {}) {
  const rows = await q(
    includeInactive
      ? "SELECT * FROM products ORDER BY name"
      : "SELECT * FROM products WHERE active = 1 ORDER BY name"
  );
  return rows.map(mapProduct);
}

export async function getProduct(id) {
  const rows = await q("SELECT * FROM products WHERE id=?", [id]);
  return rows[0] ? mapProduct(rows[0]) : null;
}

export async function getProducts(ids = []) {
  if (!ids.length) return [];
  const placeholders = ids.map(() => "?").join(",");
  return (await q(`SELECT * FROM products WHERE id IN (${placeholders})`, ids)).map(mapProduct);
}

export async function saveProduct(id, d) {
  const pid = id || newId();
  const vals = [
    d.name,
    d.genericName || "",
    d.category || "Medicines",
    d.manufacturer || "",
    d.packSize || "",
    d.countryOfOrigin || "India",
    d.mrp ?? d.price,
    d.price,
    d.ptr ?? null,
    d.ptc ?? d.price,
    d.gstRate ?? 12,
    d.hsn || "3004",
    d.gtin || "",
    d.stock ?? 0,
    d.lowStockAt ?? 10,
    d.unitsPerPack ?? 1,
    d.unitLabel || "Unit",
    d.allowLooseSale ? 1 : 0,
    d.looseUnits ?? 0,
    d.batchNo || "",
    d.expiryDate || "",
    d.schedule || "OTC",
    d.schedule !== "OTC" ? 1 : 0,
    d.storageInfo || "",
    d.imageUrl || "",
    d.agentId || "",
    d.agentName || "",
    d.purchasePrice ?? null,
    d.active !== false ? 1 : 0,
  ];
  if (id) {
    await q(
      `UPDATE products SET name=?, generic_name=?, category=?, manufacturer=?, pack_size=?,
         country_of_origin=?, mrp=?, price=?, ptr=?, ptc=?, gst_rate=?, hsn=?, gtin=?,
         stock=?, low_stock_at=?, units_per_pack=?, unit_label=?, allow_loose_sale=?, loose_units=?,
         batch_no=?, expiry_date=?, schedule=?, rx=?,
         storage_info=?, image_url=?, agent_id=?, agent_name=?, purchase_price=?, active=?
       WHERE id=?`,
      [...vals, pid]
    );
  } else {
    await q(
      `INSERT INTO products (id,name,generic_name,category,manufacturer,pack_size,country_of_origin,
         mrp,price,ptr,ptc,gst_rate,hsn,gtin,stock,low_stock_at,units_per_pack,unit_label,allow_loose_sale,loose_units,
         batch_no,expiry_date,schedule,rx,storage_info,image_url,agent_id,agent_name,purchase_price,active)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [pid, ...vals]
    );
  }
  await markStockVerified();
}

export async function removeProduct(id) {
  await q("DELETE FROM products WHERE id=?", [id]);
  await markStockVerified();
}

export async function bulkInsertSampleProducts(list) {
  let added = 0;
  for (const item of list) {
    const existing = await q("SELECT id FROM products WHERE name=?", [item.name]);
    if (!existing.length) {
      await saveProduct(null, { ...item, rx: item.schedule !== "OTC" });
      added++;
    }
  }
  await markStockVerified();
  return added;
}
