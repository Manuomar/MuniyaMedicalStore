import { newId, q } from "./connection";
import { CATEGORIES } from "../../constants";

const VALID_SCHEDULES = new Set(["OTC", "H", "H1", "X"]);

const mapCat = (r) =>
  r && {
    _id: r.id,
    name: r.name,
    description: r.description || "",
    parentId: r.parent_id || "",
    hsn: r.hsn || "3004",
    defaultGst: r.default_gst !== undefined && r.default_gst !== null ? Number(r.default_gst) : 12,
    defaultSchedule: r.default_schedule || "OTC",
    defaultLowStock: r.default_low_stock !== undefined && r.default_low_stock !== null ? Number(r.default_low_stock) : 10,
    defaultPackUnit: r.default_pack_unit || "",
    defaultCountry: r.default_country || "India",
    extraHsn: Array.isArray(r.extra_hsn) ? r.extra_hsn : [],
    active: r.active !== false,
    createdAt: r.created_at,
  };

function normalizeExtraHsn(raw, primaryCode) {
  if (!Array.isArray(raw)) return { list: [] };
  const seen = new Set([String(primaryCode || "").toUpperCase()]);
  const list = [];
  for (const item of raw) {
    const code = String(item?.code || "").replace(/[^0-9A-Za-z]/g, "").toUpperCase().slice(0, 12);
    if (!code) continue;
    if (code.length < 4) return { error: `HSN code "${code}" must be at least 4 characters.` };
    if (seen.has(code)) return { error: `Duplicate HSN code "${code}" in this category.` };
    seen.add(code);
    const gstNum = Number(item?.gst);
    const gst = Number.isFinite(gstNum) ? Math.max(0, Math.min(100, Math.round(gstNum * 100) / 100)) : 12;
    list.push({
      code,
      gst,
      label: String(item?.label || "").trim().slice(0, 60),
      active: item?.active !== false,
    });
    if (list.length >= 20) break;
  }
  return { list };
}

function normalizePayload(data) {
  const name = String(data.name || "").trim().slice(0, 60);
  if (name.length < 2) return { error: "Category name must be at least 2 characters." };
  const hsn = String(data.hsn ?? "3004").replace(/[^0-9A-Za-z]/g, "").toUpperCase().slice(0, 12);
  if (hsn.length < 4) return { error: "Primary HSN code must be at least 4 characters." };
  const rawGst = Number(data.defaultGst);
  if (!Number.isFinite(rawGst) || rawGst < 0 || rawGst > 100) {
    return { error: "GST % must be between 0 and 100." };
  }
  const defaultGst = Math.round(rawGst * 100) / 100;
  const rawSch = String(data.defaultSchedule || "OTC").toUpperCase();
  const defaultSchedule = VALID_SCHEDULES.has(rawSch) ? rawSch : "OTC";
  const rawLow = parseInt(data.defaultLowStock, 10);
  const defaultLowStock = Number.isFinite(rawLow) ? Math.max(0, rawLow) : 10;
  const extra = normalizeExtraHsn(data.extraHsn, hsn);
  if (extra.error) return extra;

  return {
    name,
    description: String(data.description || "").trim().slice(0, 180),
    parentId: String(data.parentId || "").trim().slice(0, 64),
    hsn,
    defaultGst,
    defaultSchedule,
    defaultLowStock,
    defaultPackUnit: String(data.defaultPackUnit || "").trim().slice(0, 60),
    defaultCountry: String(data.defaultCountry || "India").trim().slice(0, 60) || "India",
    extraHsn: extra.list,
    active: data.active !== false,
  };
}

async function ensureSeeded() {
  const rows = await q("SELECT COUNT(*)::int AS cnt FROM categories");
  if ((rows[0]?.cnt || 0) === 0) {
    for (const name of CATEGORIES) {
      await q(
        "INSERT INTO categories (id, name, description, active) VALUES ($1,$2,'',true) ON CONFLICT (name) DO NOTHING",
        [newId(), name]
      );
    }
  }
}

export async function listCategories() {
  await ensureSeeded();
  return (await q("SELECT * FROM categories ORDER BY name")).map(mapCat);
}

export const getCategory = async (id) =>
  mapCat((await q("SELECT * FROM categories WHERE id=$1", [id]))[0]);

export async function saveCategory(id, data) {
  const p = normalizePayload(data);
  if (p.error) return p;
  if (id && p.parentId === String(id)) p.parentId = "";

  try {
    let saved;
    if (id) {
      const upd = await q(
        `UPDATE categories
         SET name=$2, description=$3, parent_id=$4, hsn=$5, default_gst=$6,
             default_schedule=$7, default_low_stock=$8, default_pack_unit=$9,
             default_country=$10, extra_hsn=$11::jsonb, active=$12
         WHERE id=$1 RETURNING *`,
        [
          id,
          p.name,
          p.description,
          p.parentId,
          p.hsn,
          p.defaultGst,
          p.defaultSchedule,
          p.defaultLowStock,
          p.defaultPackUnit,
          p.defaultCountry,
          JSON.stringify(p.extraHsn),
          p.active,
        ]
      );
      if (!upd[0]) return { error: "Category not found.", status: 404 };
      saved = mapCat(upd[0]);
    } else {
      const cid = newId();
      const ins = await q(
        `INSERT INTO categories
           (id, name, description, parent_id, hsn, default_gst, default_schedule,
            default_low_stock, default_pack_unit, default_country, extra_hsn, active)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12) RETURNING *`,
        [
          cid,
          p.name,
          p.description,
          p.parentId,
          p.hsn,
          p.defaultGst,
          p.defaultSchedule,
          p.defaultLowStock,
          p.defaultPackUnit,
          p.defaultCountry,
          JSON.stringify(p.extraHsn),
          p.active,
        ]
      );
      saved = mapCat(ins[0]);
    }
    let updatedProducts = 0;
    if (data.applyToProducts) {
      const res = await q(
        "UPDATE products SET hsn=$2, gst_rate=$3, updated_at=now() WHERE category=$1 RETURNING id",
        [saved.name, saved.hsn, saved.defaultGst]
      );
      updatedProducts = res.length;
    }
    return { category: saved, updatedProducts };
  } catch (err) {
    if (err?.code === "23505") return { error: `Category "${p.name}" already exists.`, status: 409 };
    throw err;
  }
}

export async function removeCategory(id) {
  await q("DELETE FROM categories WHERE id=$1", [id]);
  return { ok: true };
}
