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
  purchasePrice: r.purchase_price === null || r.purchase_price === undefined ? null : Number(r.purchase_price),
  active: r.active !== false,
  updatedAt: r.updated_at,
});

export async function listProducts({ includeInactive = false } = {}) {
  const rows = await q(
    includeInactive
      ? "SELECT * FROM products ORDER BY name"
      : "SELECT * FROM products WHERE active = true ORDER BY name"
  );
  return rows.map(mapProduct);
}

export async function getProduct(id) {
  const rows = await q("SELECT * FROM products WHERE id=$1", [id]);
  return rows[0] ? mapProduct(rows[0]) : null;
}

export async function getProducts(ids) {
  return (await q("SELECT * FROM products WHERE id = ANY($1)", [ids])).map(mapProduct);
}

export async function saveProduct(id, d) {
  const vals = [
    id || newId(),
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
    Boolean(d.allowLooseSale),
    d.looseUnits ?? 0,
    d.batchNo || "",
    d.expiryDate || "",
    d.schedule || "OTC",
    d.schedule !== "OTC",
    d.storageInfo || "",
    d.imageUrl || "",
    d.agentId || "",
    d.agentName || "",
    d.purchasePrice ?? null,
    d.active !== false,
  ];
  await q(
    id
      ? `UPDATE products SET name=$2, generic_name=$3, category=$4, manufacturer=$5, pack_size=$6,
         country_of_origin=$7, mrp=$8, price=$9, ptr=$10, ptc=$11, gst_rate=$12, hsn=$13, gtin=$14,
         stock=$15, low_stock_at=$16, units_per_pack=$17, unit_label=$18, allow_loose_sale=$19, loose_units=$20,
         batch_no=$21, expiry_date=$22, schedule=$23, rx=$24,
         storage_info=$25, image_url=$26, agent_id=$27, agent_name=$28, purchase_price=$29, active=$30, updated_at=now() WHERE id=$1`
      : `INSERT INTO products (id,name,generic_name,category,manufacturer,pack_size,country_of_origin,
         mrp,price,ptr,ptc,gst_rate,hsn,gtin,stock,low_stock_at,units_per_pack,unit_label,allow_loose_sale,loose_units,
         batch_no,expiry_date,schedule,rx,storage_info,image_url,agent_id,agent_name,purchase_price,active)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30)`,
    vals
  );
  await markStockVerified();
}

export async function removeProduct(id) {
  await q("DELETE FROM products WHERE id=$1", [id]);
  await markStockVerified();
}

export async function bulkInsertSampleProducts(list) {
  let added = 0;
  for (const item of list) {
    const existing = await q("SELECT id FROM products WHERE name=$1", [item.name]);
    if (!existing.length) {
      await saveProduct(null, { ...item, rx: item.schedule !== "OTC" });
      added++;
    }
  }
  await markStockVerified();
  return added;
}
