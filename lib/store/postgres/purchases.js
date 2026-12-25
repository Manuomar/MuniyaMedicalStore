import { newId, q, tx } from "./connection";
import { markStockVerified } from "./settings";

const totalUnits = (it) => Number(it.qty || 0) + Number(it.freeQty || 0);

const mapBill = (r) =>
  r && {
    _id: r.id,
    billNo: r.bill_no,
    billDate: r.bill_date,
    agentId: r.agent_id || "",
    agentName: r.agent_name || "",
    items: Array.isArray(r.items) ? r.items : [],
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
      await c.query(
        `INSERT INTO products (id,name,generic_name,category,manufacturer,pack_size,country_of_origin,
          mrp,price,gst_rate,hsn,stock,low_stock_at,batch_no,expiry_date,schedule,rx,
          agent_id,agent_name,purchase_price,active)
         VALUES ($1,$2,$3,$4,$5,$6,'India',$7,$8,$9,$10,0,$11,$12,$13,$14,$15,$16,$17,$18,true)`,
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
          sch !== "OTC",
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

// Lock rows sorted by pid to prevent deadlocks & reject negative stock atomically
async function applyNetDeltas(c, deltaMap) {
  const entries = [...deltaMap.entries()].sort(([a], [b]) => a.localeCompare(b));
  for (const [pid, delta] of entries) {
    if (delta === 0) continue;
    const { rows } = await c.query("SELECT name, stock FROM products WHERE id=$1 FOR UPDATE", [pid]);
    if (!rows[0]) continue;
    const nextStock = Number(rows[0].stock) + delta;
    if (nextStock < 0) {
      return {
        error: `Stock conflict: Cannot reduce "${rows[0].name}" by ${Math.abs(delta)} unit(s) because only ${rows[0].stock} unit(s) are currently in stock (some units may already be sold).`,
      };
    }
    await c.query("UPDATE products SET stock=$2, updated_at=now() WHERE id=$1", [pid, nextStock]);
  }
  return { ok: true };
}

async function updateProductMeta(c, items, agent = {}) {
  for (const it of items) {
    if (!it?.pid) continue;
    await c.query(
      `UPDATE products SET
         batch_no = CASE WHEN $2 <> '' THEN $2 ELSE batch_no END,
         expiry_date = CASE WHEN $3 <> '' THEN $3 ELSE expiry_date END,
         purchase_price = $4,
         mrp = CASE WHEN $5 > 0 THEN $5 ELSE mrp END,
         price = CASE WHEN $6 > 0 AND ($5 = 0 OR $6 <= $5) THEN $6 ELSE price END,
         agent_id = CASE WHEN $7 <> '' THEN $7 ELSE agent_id END,
         agent_name = CASE WHEN $8 <> '' THEN $8 ELSE agent_name END,
         hsn = CASE WHEN $9 <> '' THEN $9 ELSE hsn END,
         gst_rate = $10
       WHERE id = $1`,
      [
        it.pid,
        it.batchNo || "",
        it.expiryDate || "",
        it.purchaseRate ?? null,
        it.mrp ?? 0,
        it.sellingPrice ?? 0,
        agent.agentId || "",
        agent.agentName || "",
        it.hsn || "",
        Number(it.gstRate ?? 12),
      ]
    );
  }
}

export const listPurchaseBills = async () =>
  (await q("SELECT * FROM purchase_bills ORDER BY bill_date DESC, created_at DESC LIMIT 500")).map(mapBill);

export const getPurchaseBill = async (id) =>
  mapBill((await q("SELECT * FROM purchase_bills WHERE id=$1", [id]))[0]);

export const savePurchaseBill = (id, data) =>
  tx(async (c) => {
    let oldItems = [];
    if (id) {
      const { rows } = await c.query("SELECT * FROM purchase_bills WHERE id=$1 FOR UPDATE", [id]);
      if (!rows[0]) return { error: "Purchase bill not found." };
      oldItems = Array.isArray(rows[0].items) ? rows[0].items : [];
    }
    const items = await resolveNewProducts(c, data.items || [], data);
    const deltaMap = buildNetDeltaMap(oldItems, items);
    const deltaRes = await applyNetDeltas(c, deltaMap);
    if (deltaRes.error) return deltaRes;
    await updateProductMeta(c, items, data);

    if (id) {
      const upd = await c.query(
        `UPDATE purchase_bills SET bill_no=$2, bill_date=$3, agent_id=$4, agent_name=$5, items=$6,
          subtotal=$7, gst_amount=$8, discount=$9, total=$10, paid_amount=$11, payment_status=$12,
          payment_method=$13, notes=$14 WHERE id=$1 RETURNING *`,
        [
          id,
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
      await markStockVerified();
      return { bill: mapBill(upd.rows[0]) };
    }

    const bid = newId();
    const ins = await c.query(
      `INSERT INTO purchase_bills (id,bill_no,bill_date,agent_id,agent_name,items,subtotal,gst_amount,
        discount,total,paid_amount,payment_status,payment_method,notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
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
    await markStockVerified();
    return { bill: mapBill(ins.rows[0]) };
  });

export const removePurchaseBill = (id) =>
  tx(async (c) => {
    const { rows } = await c.query("SELECT items FROM purchase_bills WHERE id=$1 FOR UPDATE", [id]);
    if (!rows[0]) return { error: "Purchase bill not found.", status: 404 };
    const deltaMap = buildNetDeltaMap(rows[0].items || [], []);
    const deltaRes = await applyNetDeltas(c, deltaMap);
    if (deltaRes.error) return { error: deltaRes.error, status: 409 };
    await c.query("DELETE FROM purchase_bills WHERE id=$1", [id]);
    await markStockVerified();
    return { ok: true };
  });
