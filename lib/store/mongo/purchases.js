import PurchaseBill from "./models/PurchaseBill";
import Product from "./models/Product";
import Settings from "./models/Settings";
import { many, plain } from "./connection";

const touchStock = () =>
  Settings.updateOne({ _key: "operations" }, { $set: { stockLastUpdatedAt: new Date() } }, { upsert: true });

const totalUnits = (it) => Number(it.qty || 0) + Number(it.freeQty || 0);

// Compute net stock delta per product ID (newItems - oldItems)
function buildNetDeltaMap(oldItems = [], newItems = []) {
  const map = new Map();
  for (const it of oldItems) {
    if (!it?.pid) continue;
    map.set(String(it.pid), (map.get(String(it.pid)) || 0) - totalUnits(it));
  }
  for (const it of newItems) {
    if (!it?.pid) continue;
    map.set(String(it.pid), (map.get(String(it.pid)) || 0) + totalUnits(it));
  }
  return map;
}

// Marg ERP style: auto-create new Product directly from a Purchase Bill row!
async function resolveNewProducts(items, agent) {
  const resolved = [];
  for (const it of items) {
    if (it.isNew || !it.pid) {
      const mrp = Number(it.mrp || it.sellingPrice || it.purchaseRate || 0);
      const price = Math.min(mrp, Number(it.sellingPrice || mrp));
      const sch = it.schedule || "OTC";
      const created = await Product.create({
        name: it.name,
        genericName: it.genericName || "",
        manufacturer: it.manufacturer || "",
        packSize: it.packSize || "",
        category: it.category || "Medicines",
        countryOfOrigin: "India",
        mrp,
        price,
        purchasePrice: Number(it.purchaseRate || 0),
        gstRate: Number(it.gstRate ?? 12),
        hsn: it.hsn || "3004",
        stock: 0, // stock delta applied atomically right after
        lowStockAt: Number(it.lowStockAt ?? 10),
        batchNo: it.batchNo || "",
        expiryDate: it.expiryDate || "",
        schedule: sch,
        rx: sch !== "OTC",
        agentId: agent.agentId || "",
        agentName: agent.agentName || "",
        active: true,
      });
      resolved.push({ ...it, pid: String(created._id), isNew: false });
    } else {
      resolved.push(it);
    }
  }
  return resolved;
}

// Apply net deltas atomically; rollback all applied deltas if any decrement would go negative!
async function applyNetDeltas(deltaMap) {
  const applied = [];
  for (const [pid, delta] of deltaMap.entries()) {
    if (delta === 0) continue;
    if (delta > 0) {
      const res = await Product.findOneAndUpdate(
        { _id: pid },
        { $inc: { stock: delta } }
      );
      if (res) applied.push({ pid, delta });
    } else {
      const dec = Math.abs(delta);
      const res = await Product.findOneAndUpdate(
        { _id: pid, stock: { $gte: dec } },
        { $inc: { stock: -dec } }
      );
      if (!res) {
        const prod = await Product.findById(pid).lean();
        if (!prod) continue; // deleted product — skip safely
        // Rollback already-applied changes before returning stock conflict
        for (const a of applied) {
          await Product.updateOne({ _id: a.pid }, { $inc: { stock: -a.delta } });
        }
        return {
          error: `Stock conflict: Cannot reduce "${prod.name}" by ${dec} unit(s) because only ${prod.stock} unit(s) are currently in stock (some units may already be sold).`,
        };
      }
      applied.push({ pid, delta });
    }
  }
  return { ok: true };
}

async function updateProductMeta(items, agent = {}) {
  for (const it of items) {
    if (!it?.pid) continue;
    const patch = {};
    if (it.batchNo) patch.batchNo = it.batchNo;
    if (it.expiryDate) patch.expiryDate = it.expiryDate;
    if (it.purchaseRate !== undefined && it.purchaseRate !== null && Number(it.purchaseRate) >= 0) {
      patch.purchasePrice = Number(it.purchaseRate);
    }
    if (Number(it.mrp) > 0) patch.mrp = Number(it.mrp);
    if (Number(it.sellingPrice) > 0 && (!Number(it.mrp) || Number(it.sellingPrice) <= Number(it.mrp))) {
      patch.price = Number(it.sellingPrice);
    }
    if (agent.agentId) patch.agentId = agent.agentId;
    if (agent.agentName) patch.agentName = agent.agentName;
    if (it.hsn) patch.hsn = it.hsn;
    if (it.gstRate !== undefined && it.gstRate !== null && Number.isFinite(Number(it.gstRate))) {
      patch.gstRate = Number(it.gstRate);
    }
    if (Object.keys(patch).length) {
      await Product.updateOne({ _id: it.pid }, { $set: patch });
    }
  }
}

export const listPurchaseBills = () =>
  many(PurchaseBill.find().sort({ billDate: -1, createdAt: -1 }).limit(500));

export const getPurchaseBill = async (id) => plain(await PurchaseBill.findById(id).lean());

export async function savePurchaseBill(id, data) {
  const existing = id ? await PurchaseBill.findById(id).lean() : null;
  if (id && !existing) return { error: "Purchase bill not found." };

  const itemsWithIds = await resolveNewProducts(data.items || [], data);
  const deltaMap = buildNetDeltaMap(existing?.items || [], itemsWithIds);
  const deltaRes = await applyNetDeltas(deltaMap);
  if (deltaRes.error) return deltaRes;

  await updateProductMeta(itemsWithIds, data);
  const payload = { ...data, items: itemsWithIds };

  if (id) {
    const updated = await PurchaseBill.findByIdAndUpdate(id, payload, {
      new: true,
      runValidators: true,
    }).lean();
    await touchStock();
    return { bill: plain(updated) };
  }

  const doc = await PurchaseBill.create(payload);
  await touchStock();
  return { bill: plain(doc.toObject()) };
}

export async function removePurchaseBill(id) {
  const existing = await PurchaseBill.findById(id).lean();
  if (!existing) return { error: "Purchase bill not found.", status: 404 };

  const deltaMap = buildNetDeltaMap(existing.items || [], []);
  const deltaRes = await applyNetDeltas(deltaMap);
  if (deltaRes.error) return { error: deltaRes.error, status: 409 };

  await PurchaseBill.deleteOne({ _id: id });
  await touchStock();
  return { ok: true };
}
