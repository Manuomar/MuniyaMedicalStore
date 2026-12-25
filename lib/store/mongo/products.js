import Product from "./models/Product";
import Settings from "./models/Settings";

const normalizeProduct = (d) =>
  d && {
    ...d,
    _id: String(d._id),
    mrp: Number(d.mrp ?? d.price ?? 0),
    price: Number(d.price ?? 0),
    gstRate: Number(d.gstRate ?? 12),
    hsn: d.hsn || "3004",
    countryOfOrigin: d.countryOfOrigin || "India",
    schedule: d.schedule || (d.rx ? "H" : "OTC"),
    rx: d.schedule ? d.schedule !== "OTC" : Boolean(d.rx),
    active: d.active !== false,
    lowStockAt: Number(d.lowStockAt ?? 10),
  };

const touchStockUpdated = () =>
  Settings.updateOne({ _key: "main" }, { stockLastUpdatedAt: new Date() }, { upsert: true });

export async function listProducts({ includeInactive = false } = {}) {
  const filter = includeInactive ? {} : { active: { $ne: false } };
  const rows = await Product.find(filter).sort({ name: 1 }).lean();
  return rows.map(normalizeProduct);
}

export async function getProduct(id) {
  const doc = await Product.findById(id).lean();
  return normalizeProduct(doc);
}

export async function getProducts(ids) {
  const rows = await Product.find({ _id: { $in: ids } }).lean();
  return rows.map(normalizeProduct);
}

export async function saveProduct(id, data) {
  if (id) {
    await Product.findByIdAndUpdate(id, data, { runValidators: true });
  } else {
    await Product.create(data);
  }
  await touchStockUpdated();
}

export async function removeProduct(id) {
  await Product.findByIdAndDelete(id);
  await touchStockUpdated();
}

export async function bulkInsertSampleProducts(list) {
  let added = 0;
  for (const item of list) {
    const exists = await Product.findOne({ name: item.name }).lean();
    if (!exists) {
      await Product.create({ ...item, rx: item.schedule !== "OTC" });
      added++;
    }
  }
  await touchStockUpdated();
  return added;
}
