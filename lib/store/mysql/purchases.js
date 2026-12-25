import { newId, parseJson, q, tx } from "./connection";
import { markStockVerified } from "./settings";

const totalUnits = (it) => Number(it.qty || 0) + Number(it.freeQty || 0);

const mapBill = (r) =>
  r && {
    _id: r.id,
    billNo: r.bill_no,
    billDate: r.bill_date,
    agentId: r.agent_id || "",
    agentName: r.agent_name || "",
    items: parseJson(r.items, []),
    subtotal: Number(r.subtotal),
    gstAmount: Number(r.gst_amount),
    discount: Number(r.discount),
    total: Number(r.total),
    paidAmount: Number(r.paid_amount),
    paymentStatus: r.payment_status,
    paymentMethod: r.payment_method,
    notes: r.notes || "",
    createdAt: r.created_at,
  };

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

async function resolveNewProducts(c, items, agent) {
  const resolved = [];
  for (const it of items) {
    if (it.isNew || !it.pid) {
      const pid = newId();
      const mrp = Number(it.mrp || it.sellingPrice || it.purchaseRate || 0);
      const price = Math.min(mrp, Number(it.sellingPrice || mrp));
      const sch = it.schedule || "OTC";
      await c.execute(
        `INSERT INTO products (id,name,generic_name,category,manufacturer,pack_size,country_of_origin,
          mrp,price,gst_rate,hsn,stock,low_stock_at,batch_no,expiry_date,schedule,rx,
          agent_id,agent_name,purchase_price,active)
         VALUES (?,?,?,?,?,?,'India',?,?,?,?,0,?,?,?,?,?,?,?,?,1)`,
        [
          pid,
          it.name,
          it.genericName || "",
          it.category || "Medicines",
          it.manufacturer || "",
          it.packSize || "",
          mrp,
          price,
          Number(it.gstRate ?? 12),
          it.hsn || "3004",
          Number(it.lowStockAt ?? 10),
          it.batchNo || "",
          it.expiryDate || "",
          sch,
          sch !== "OTC" ? 1 : 0,
          agent.agentId || "",
          agent.agentName || "",
          Number(it.purchaseRate || 0),
        ]
      );
      resolved.push({ ...it, pid, isNew: false });
    } else {
      resolved.push(it);
    }
  }
  return resolved;
}

async function applyNetDeltas(c, deltaMap) {
  const entries = [...deltaMap.entries()].sort(([a], [b]) => a.localeCompare(b));
  for (const [pid, delta] of entries) {
    if (delta === 0) continue;
    const [rows] = await c.execute("SELECT name, stock FROM products WHERE id=? FOR UPDATE", [pid]);
    if (!rows[0]) continue;
    const nextStock = Number(rows[0].stock) + delta;
    if (nextStock < 0) {
      return {
        error: `Stock conflict: Cannot reduce "${rows[0].name}" by ${Math.abs(delta)} unit(s) because only ${rows[0].stock} unit(s) are currently in stock (some units may already be sold).`,
      };
    }
    await c.execute("UPDATE products SET stock=? WHERE id=?", [nextStock, pid]);
  }
  return { ok: true };
}

async function updateProductMeta(c, items, agent = {}) {
  for (const it of items) {
    if (!it?.pid) continue;
    await c.execute(
      `UPDATE products SET
         batch_no = CASE WHEN ? <> '' THEN ? ELSE batch_no END,
         expiry_date = CASE WHEN ? <> '' THEN ? ELSE expiry_date END,
         purchase_price = ?,
         mrp = CASE WHEN ? > 0 THEN ? ELSE mrp END,
         price = CASE WHEN ? > 0 AND (? = 0 OR ? <= ?) THEN ? ELSE price END,
         hsn = CASE WHEN ? <> '' THEN ? ELSE hsn END,
         gst_rate = ?,
         agent_id = CASE WHEN ? <> '' THEN ? ELSE agent_id END,
         agent_name = CASE WHEN ? <> '' THEN ? ELSE agent_name END
       WHERE id = ?`,
      [
        it.batchNo || "",
        it.batchNo || "",
        it.expiryDate || "",
        it.expiryDate || "",
        it.purchaseRate ?? null,
        it.mrp ?? 0,
        it.mrp ?? 0,
        it.sellingPrice ?? 0,
        it.mrp ?? 0,
        it.sellingPrice ?? 0,
        it.mrp ?? 0,
        it.sellingPrice ?? 0,
        it.hsn || "",
        it.hsn || "",
        Number(it.gstRate ?? 12),
        agent.agentId || "",
        agent.agentId || "",
        agent.agentName || "",
        agent.agentName || "",
        it.pid,
      ]
    );
  }
}

export const listPurchaseBills = async () =>
  (await q("SELECT * FROM purchase_bills ORDER BY bill_date DESC, created_at DESC LIMIT 500")).map(mapBill);

export const getPurchaseBill = async (id) =>
  mapBill((await q("SELECT * FROM purchase_bills WHERE id=?", [id]))[0]);

export const savePurchaseBill = (id, data) =>
  tx(async (c) => {
    let oldItems = [];
    if (id) {
      const [rows] = await c.execute("SELECT * FROM purchase_bills WHERE id=? FOR UPDATE", [id]);
      if (!rows[0]) return { error: "Purchase bill not found." };
      oldItems = parseJson(rows[0].items, []);
    }
    const items = await resolveNewProducts(c, data.items || [], data);
    const deltaMap = buildNetDeltaMap(oldItems, items);
    const deltaRes = await applyNetDeltas(c, deltaMap);
    if (deltaRes.error) return deltaRes;
    await updateProductMeta(c, items, data);

    const bid = id || newId();
    if (id) {
      await c.execute(
        `UPDATE purchase_bills SET bill_no=?, bill_date=?, agent_id=?, agent_name=?, items=?,
          subtotal=?, gst_amount=?, discount=?, total=?, paid_amount=?, payment_status=?,
          payment_method=?, notes=? WHERE id=?`,
        [
          data.billNo,
          data.billDate,
          data.agentId || "",
          data.agentName || "",
          JSON.stringify(items),
          data.subtotal,
          data.gstAmount,
          data.discount,
          data.total,
          data.paidAmount,
          data.paymentStatus,
          data.paymentMethod,
          data.notes || "",
          id,
        ]
      );
    } else {
      await c.execute(
        `INSERT INTO purchase_bills (id,bill_no,bill_date,agent_id,agent_name,items,subtotal,gst_amount,
          discount,total,paid_amount,payment_status,payment_method,notes)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          bid,
          data.billNo,
          data.billDate,
          data.agentId || "",
          data.agentName || "",
          JSON.stringify(items),
          data.subtotal,
          data.gstAmount,
          data.discount,
          data.total,
          data.paidAmount,
          data.paymentStatus,
          data.paymentMethod,
          data.notes || "",
        ]
      );
    }
    await markStockVerified();
    const [saved] = await c.execute("SELECT * FROM purchase_bills WHERE id=?", [bid]);
    return { bill: mapBill(saved[0]) };
  });

export const removePurchaseBill = (id) =>
  tx(async (c) => {
    const [rows] = await c.execute("SELECT items FROM purchase_bills WHERE id=? FOR UPDATE", [id]);
    if (!rows[0]) return { error: "Purchase bill not found.", status: 404 };
    const deltaMap = buildNetDeltaMap(parseJson(rows[0].items, []), []);
    const deltaRes = await applyNetDeltas(c, deltaMap);
    if (deltaRes.error) return { error: deltaRes.error, status: 409 };
    await c.execute("DELETE FROM purchase_bills WHERE id=?", [id]);
    await markStockVerified();
    return { ok: true };
  });
