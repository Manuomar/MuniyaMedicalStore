import Category from "./models/Category";
import Product from "./models/Product";
import { many, plain } from "./connection";
import { CATEGORIES } from "../../constants";

const VALID_SCHEDULES = new Set(["OTC", "H", "H1", "X"]);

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
    payload: {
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
    },
  };
}

async function ensureSeeded() {
  const count = await Category.estimatedDocumentCount();
  if (count === 0) {
    await Category.insertMany(
      CATEGORIES.map((name) => ({ name, description: "", active: true })),
      { ordered: false }
    ).catch(() => {});
  }
}

export async function listCategories() {
  await ensureSeeded();
  return many(Category.find().sort({ name: 1 }));
}

export const getCategory = async (id) => plain(await Category.findById(id).lean());

export async function saveCategory(id, data) {
  const parsed = normalizePayload(data);
  if (parsed.error) return parsed;
  if (id && parsed.payload.parentId === String(id)) {
    parsed.payload.parentId = "";
  }
  try {
    let saved;
    if (id) {
      const updated = await Category.findByIdAndUpdate(id, parsed.payload, {
        new: true,
        runValidators: true,
      }).lean();
      if (!updated) return { error: "Category not found.", status: 404 };
      saved = plain(updated);
    } else {
      const created = await Category.create(parsed.payload);
      saved = plain(created.toObject());
    }
    let updatedProducts = 0;
    if (data.applyToProducts) {
      const res = await Product.updateMany(
        { category: saved.name },
        { $set: { hsn: saved.hsn, gstRate: saved.defaultGst } }
      );
      updatedProducts = Number(res.modifiedCount || 0);
    }
    return { category: saved, updatedProducts };
  } catch (err) {
    if (err?.code === 11000) return { error: `Category "${parsed.payload.name}" already exists.`, status: 409 };
    throw err;
  }
}

export async function removeCategory(id) {
  await Category.findByIdAndDelete(id);
  return { ok: true };
}
