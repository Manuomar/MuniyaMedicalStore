import Product from "./models/Product";
import Order from "./models/Order";
import H1Entry from "./models/H1Entry";
import Settings from "./models/Settings";
import { many, nextSeq, plain, restoreStock } from "./connection";
import { DEFAULT_SETTINGS, POLICY_VERSION, SCHEDULES } from "../../constants";
import { indianFY } from "../../validate";

// Ensure any POS counter bill saved before schema reload still reports source="POS"
const isPosRecord = (d) =>
  Boolean(
    d &&
      (d.source === "POS" ||
        d.email === "walk-in@counter.local" ||
        d.address === "Over-the-Counter Sale")
  );

const normalizeOrder = (d) => {
  if (!d) return d;
  const p = plain(d);
  const pos = isPosRecord(p);
  return {
    ...p,
    source: pos ? "POS" : "ONLINE",
    paymentStatus: p.paymentStatus || (pos ? "Paid" : "Pending"),
    paymentMethod: p.paymentMethod || (pos ? "Cash" : "COD"),
  };
};

const manyOrders = async (query) => (await query.lean()).map(normalizeOrder);

export async function createOrder(info, list, settings = DEFAULT_SETTINGS) {
  const items = [];
  try {
    for (const i of list) {
      const check = await Product.findById(i.id).lean();
      if (!check || check.active === false) {
        await restoreStock(items);
        return { error: "One or more selected products are unavailable." };
      }
      const sch = check.schedule || (check.rx ? "H" : "OTC");
      if (!SCHEDULES[sch]?.onlineAllowed) {
        await restoreStock(items);
        return { error: `${check.name} (Schedule X) is available in-store only.` };
      }
      const p = await Product.findOneAndUpdate(
        { _id: i.id, stock: { $gte: i.qty }, active: { $ne: false } },
        { $inc: { stock: -i.qty } }
      );
      if (!p) {
        await restoreStock(items);
        return { error: `Insufficient stock for ${check.name}.` };
      }
      const price = Number(p.price);
      const gstRate = Number(p.gstRate ?? 12);
      items.push({
        pid: String(p._id),
        name: p.name,
        genericName: p.genericName || "",
        manufacturer: p.manufacturer || "",
        packSize: p.packSize || "",
        batchNo: p.batchNo || "",
        expiryDate: p.expiryDate || "",
        hsn: p.hsn || "3004",
        gstRate,
        mrp: Number(p.mrp ?? price),
        price,
        qty: i.qty,
        schedule: sch,
      });
    }

    const subtotal = Math.round(items.reduce((s, i) => s + i.price * i.qty, 0) * 100) / 100;
    const minOrder = Number(settings?.minOrderValue || 0);
    if (minOrder > 0 && subtotal < minOrder) {
      await restoreStock(items);
      return { error: `Minimum order value is ₹${minOrder}.` };
    }

    // GST portion embedded in GST-inclusive Indian MRP prices
    const gstAmount =
      Math.round(
        items.reduce((s, i) => {
          const line = i.price * i.qty;
          const r = Number(i.gstRate || 0);
          return s + (r > 0 ? line - line / (1 + r / 100) : 0);
        }, 0) * 100
      ) / 100;

    const freeAbove = Number(settings?.freeDeliveryAbove ?? 499);
    const feeBase = Number(settings?.deliveryFee ?? 30);
    const deliveryFee = freeAbove > 0 && subtotal >= freeAbove ? 0 : feeBase;
    const total = Math.round((subtotal + deliveryFee) * 100) / 100;

    const fy = indianFY();
    const seq = await nextSeq(`inv:${fy}`);
    const invoiceNo = `MMS/${fy}/${String(seq).padStart(4, "0")}`;
    const rxRequired = items.some((i) => i.schedule !== "OTC");

    const order = await Order.create({
      ...info,
      invoiceNo,
      items,
      subtotal,
      discount: 0,
      gstAmount,
      deliveryFee,
      total,
      paymentMethod: "COD",
      paymentStatus: "Pending",
      rxRequired,
      rxStatus: rxRequired ? "Pending" : "Not Required",
      status: rxRequired ? "Awaiting Rx" : "Pending",
      trackingNote: rxRequired
        ? "Order placed. Waiting for registered pharmacist verification."
        : "Order placed. Preparing items for dispatch.",
      trackingHistory: [
        {
          status: rxRequired ? "Awaiting Rx" : "Pending",
          note: rxRequired
            ? "Order received with prescription upload."
            : "Order received (OTC — Cash on Delivery).",
          by: info.email || "customer",
          at: new Date(),
        },
      ],
      consentAt: new Date(),
      consentVersion: POLICY_VERSION,
    });
    await Settings.updateOne({ _key: "operations" }, { $set: { stockLastUpdatedAt: new Date() } }, { upsert: true });
    return { id: String(order._id), invoiceNo, total };
  } catch (e) {
    await restoreStock(items);
    throw e;
  }
}

export async function createCounterSale(info, list, actor = "admin") {
  const items = [];
  const snapshots = [];
  const rollbackSnapshots = async () => {
    for (let k = snapshots.length - 1; k >= 0; k--) {
      const s = snapshots[k];
      await Product.updateOne({ _id: s.pid }, { $set: { stock: s.stock, looseUnits: s.looseUnits } });
    }
  };
  try {
    for (const i of list) {
      const check = await Product.findById(i.id).lean();
      if (!check) {
        await rollbackSnapshots();
        return { error: "One or more selected products were not found." };
      }
      const packSize = Math.max(1, Math.floor(Number(check.unitsPerPack || 1)));
      const isLoose = i.sellMode === "LOOSE" && Boolean(check.allowLooseSale) && packSize > 1;
      const curStock = Math.max(0, Math.floor(Number(check.stock || 0)));
      const curLoose = Math.max(0, Math.floor(Number(check.looseUnits || 0)));
      const totalAvail = curStock * packSize + curLoose;
      const deduct = isLoose ? i.qty : i.qty * packSize;
      if (totalAvail < deduct) {
        await rollbackSnapshots();
        return {
          error: isLoose
            ? `Insufficient stock for ${check.name}. Only ${totalAvail} ${check.unitLabel || "unit"}(s) left.`
            : `Insufficient stock for ${check.name}. Only ${curStock} full pack(s) left.`,
        };
      }
      const nextTotal = totalAvail - deduct;
      const nextStock = Math.floor(nextTotal / packSize);
      const nextLoose = nextTotal % packSize;
      const p = await Product.findOneAndUpdate(
        { _id: i.id, stock: curStock, looseUnits: curLoose },
        { $set: { stock: nextStock, looseUnits: nextLoose } }
      );
      if (!p) {
        await rollbackSnapshots();
        return { error: `Stock changed for ${check.name}. Please retry billing.` };
      }
      snapshots.push({ pid: i.id, stock: curStock, looseUnits: curLoose });
      const basePrice = Number(p.price);
      const baseMrp = Number(p.mrp ?? basePrice);
      const unitMrp = isLoose ? Math.round((baseMrp / packSize) * 100) / 100 : baseMrp;
      const unitPrice = isLoose ? Math.round((basePrice / packSize) * 100) / 100 : basePrice;
      const unitLabel = isLoose ? p.unitLabel || "Unit" : "Pack";
      items.push({
        pid: String(p._id),
        name: isLoose ? `${p.name} (Loose ${unitLabel})` : p.name,
        genericName: p.genericName || "",
        manufacturer: p.manufacturer || "",
        packSize: isLoose ? `1 ${unitLabel} (of ${packSize})` : p.packSize || "",
        batchNo: p.batchNo || "",
        expiryDate: p.expiryDate || "",
        hsn: p.hsn || "3004",
        gstRate: Number(p.gstRate ?? 12),
        mrp: unitMrp,
        price: unitPrice,
        qty: i.qty,
        sellMode: isLoose ? "LOOSE" : "PACK",
        unitLabel,
        schedule: p.schedule || (p.rx ? "H" : "OTC"),
      });
    }

    const subtotal = Math.round(items.reduce((s, i) => s + i.price * i.qty, 0) * 100) / 100;
    const rawDiscount = Number(info.discount || 0);
    const discount = Number.isFinite(rawDiscount)
      ? Math.max(0, Math.min(subtotal, Math.round(rawDiscount * 100) / 100))
      : 0;
    const total = Math.max(0, Math.round((subtotal - discount) * 100) / 100);
    const ratio = subtotal > 0 ? total / subtotal : 0;
    const gstAmount =
      Math.round(
        items.reduce((s, i) => {
          const line = i.price * i.qty * ratio;
          return s + (i.gstRate > 0 ? line - line / (1 + i.gstRate / 100) : 0);
        }, 0) * 100
      ) / 100;

    const fy = indianFY();
    const seq = await nextSeq(`inv:${fy}`);
    const invoiceNo = `MMS/${fy}/${String(seq).padStart(4, "0")}`;
    const rxRequired = items.some((i) => i.schedule !== "OTC");
    const payMethod = ["Cash", "UPI", "Card"].includes(info.paymentMethod) ? info.paymentMethod : "Cash";
    const paymentRef = payMethod === "Cash" ? "" : String(info.paymentRef || "").trim().slice(0, 80);
    const rawCash = Number(info.cashReceived || 0);
    const cashReceived =
      payMethod === "Cash" && Number.isFinite(rawCash) && rawCash > 0
        ? Math.round(rawCash * 100) / 100
        : payMethod === "Cash"
          ? total
          : 0;
    const changeReturned =
      payMethod === "Cash" ? Math.max(0, Math.round((cashReceived - total) * 100) / 100) : 0;

    const order = await Order.create({
      invoiceNo,
      email: "walk-in@counter.local",
      name: info.name || "Walk-in Customer",
      phone: info.phone || "",
      address: info.address || "Over-the-Counter Sale",
      items,
      subtotal,
      discount,
      gstAmount,
      deliveryFee: 0,
      total,
      source: "POS",
      paymentMethod: payMethod,
      paymentStatus: "Paid",
      paymentRef,
      cashReceived,
      changeReturned,
      status: "Delivered",
      rxRequired,
      rxStatus: rxRequired ? "Verified" : "Not Required",
      rxVerifiedBy: rxRequired ? actor : "",
      rxVerifiedAt: rxRequired ? new Date() : null,
      prescriberName: info.prescriberName || "",
      prescriberAddress: info.prescriberAddress || "",
      trackingNote: `Counter sale completed (${payMethod}${paymentRef ? ` · Ref: ${paymentRef}` : ""}).`,
      trackingHistory: [
        {
          status: "Delivered",
          note: `Over-the-counter sale recorded (${payMethod}${paymentRef ? ` · Ref: ${paymentRef}` : ""}).`,
          by: actor,
          at: new Date(),
        },
      ],
      consentAt: new Date(),
      consentVersion: POLICY_VERSION,
    });

    // Auto-record Schedule H1 items in statutory register
    for (const it of items.filter((x) => x.schedule === "H1")) {
      const serialNo = await nextSeq("h1");
      await H1Entry.create({
        serialNo,
        orderId: String(order._id),
        pid: it.pid,
        invoiceNo,
        supplyDate: new Date(),
        prescriberName: info.prescriberName || "Walk-in prescription",
        prescriberAddress: info.prescriberAddress || "",
        patientName: info.name || "Walk-in Customer",
        patientAddress: info.address || "Counter sale",
        medicineName: it.name,
        batchNo: it.batchNo || "",
        expiryDate: it.expiryDate || "",
        qty: it.qty,
        verifiedBy: actor,
      });
    }

    await Settings.updateOne({ _key: "operations" }, { $set: { stockLastUpdatedAt: new Date() } }, { upsert: true });
    return {
      id: String(order._id),
      invoiceNo,
      subtotal,
      discount,
      gstAmount,
      total,
      paymentMethod: payMethod,
      paymentRef,
      cashReceived,
      changeReturned,
    };
  } catch (e) {
    await restoreStock(items);
    throw e;
  }
}

export async function listOrders({ status, source, paymentMethod } = {}) {
  const clauses = [];
  if (status && status !== "All") clauses.push({ status });
  if (source === "POS") {
    clauses.push({
      $or: [
        { source: "POS" },
        { email: "walk-in@counter.local" },
        { address: "Over-the-Counter Sale" },
      ],
    });
  } else if (source === "ONLINE") {
    clauses.push({
      source: { $ne: "POS" },
      email: { $ne: "walk-in@counter.local" },
      address: { $ne: "Over-the-Counter Sale" },
    });
  }
  if (paymentMethod && paymentMethod !== "All") clauses.push({ paymentMethod });
  const filter = clauses.length ? { $and: clauses } : {};
  return manyOrders(Order.find(filter).sort({ createdAt: -1 }).limit(500));
}

export async function updateOrderPayment(
  id,
  { paymentMethod, paymentStatus, paymentRef = "", actor = "admin" } = {}
) {
  const method = ["Cash", "UPI", "Card", "COD"].includes(paymentMethod) ? paymentMethod : "Cash";
  const status = ["Paid", "Pending"].includes(paymentStatus) ? paymentStatus : "Paid";
  const cleanRef = method === "Cash" || method === "COD" ? "" : String(paymentRef || "").trim().slice(0, 80);
  const old = await Order.findOneAndUpdate(
    { _id: id, status: { $ne: "Cancelled" } },
    {
      $set: {
        paymentMethod: method,
        paymentStatus: status,
        paymentRef: cleanRef,
      },
      $push: {
        trackingHistory: {
          status: `Payment ${status}`,
          note: `Payment updated to ${method} (${status})${cleanRef ? ` · Ref: ${cleanRef}` : ""}.`,
          by: String(actor || "admin").slice(0, 100),
          at: new Date(),
        },
      },
    },
    { runValidators: true }
  );
  return Boolean(old);
}

export const ordersFor = (email) => manyOrders(Order.find({ email }).sort({ createdAt: -1 }));

export const getOrder = async (id) => normalizeOrder(await Order.findById(id).lean());

export async function setStatus(id, status, { note = "", actor = "admin" } = {}) {
  const cleanNote = String(note || "").trim().slice(0, 300);
  const old = await Order.findOneAndUpdate(
    { _id: id, status: { $ne: "Cancelled" } },
    {
      $set: { status, ...(cleanNote ? { trackingNote: cleanNote } : {}) },
      $push: {
        trackingHistory: {
          status,
          note: cleanNote || `Order marked as ${status}.`,
          by: String(actor || "admin").slice(0, 100),
          at: new Date(),
        },
      },
    },
    { runValidators: true }
  );
  if (old && status === "Cancelled") {
    await restoreStock(old.items);
    await Settings.updateOne({ _key: "operations" }, { $set: { stockLastUpdatedAt: new Date() } }, { upsert: true });
  }
  return Boolean(old);
}

export async function removeOrder(id) {
  const order = await Order.findById(id).lean();
  if (!order) return { error: "Order not found." };
  if (order.status !== "Cancelled") {
    return { error: "Only cancelled orders can be deleted to preserve audit integrity." };
  }
  const hasH1 = await H1Entry.exists({ orderId: String(id) });
  if (hasH1) {
    return { error: "Orders linked to the Schedule H1 Register cannot be deleted (3-year rule)." };
  }
  await Order.deleteOne({ _id: id });
  return { ok: true };
}

export async function verifyOrderRx(id, { rxStatus, rxNote, verifiedBy, itemBatches }) {
  const order = await Order.findById(id);
  if (!order || order.status === "Cancelled") return { error: "This order cannot be updated." };

  if (Array.isArray(itemBatches) && itemBatches.length) {
    for (const upd of itemBatches) {
      const target = order.items.find((it) => it.pid === upd.pid);
      if (target) {
        if (typeof upd.batchNo === "string") target.batchNo = upd.batchNo.trim().slice(0, 40).toUpperCase();
        if (typeof upd.expiryDate === "string") target.expiryDate = upd.expiryDate.trim().slice(0, 10);
      }
    }
    order.markModified("items");
  }

  order.rxStatus = rxStatus;
  order.rxNote = String(rxNote || "").trim().slice(0, 400);
  order.rxVerifiedBy = String(verifiedBy || "").trim().slice(0, 100);
  order.rxVerifiedAt = new Date();
  if (rxStatus === "Verified" && order.status === "Awaiting Rx") {
    order.status = "Processing";
  }
  order.trackingHistory = Array.isArray(order.trackingHistory) ? order.trackingHistory : [];
  order.trackingHistory.push({
    status: `Rx ${rxStatus}`,
    note: order.rxNote || `Prescription ${rxStatus.toLowerCase()} by pharmacist.`,
    by: order.rxVerifiedBy,
    at: new Date(),
  });
  order.trackingNote = order.rxNote || `Prescription ${rxStatus.toLowerCase()}.`;
  await order.save();

  // Auto-populate Schedule H1 Register (Rule 65(3)(h), 3-year retention)
  let h1Added = 0;
  if (rxStatus === "Verified") {
    const h1Items = order.items.filter((i) => i.schedule === "H1");
    for (const it of h1Items) {
      const exists = await H1Entry.findOne({ orderId: String(order._id), pid: it.pid }).lean();
      if (!exists) {
        const serialNo = await nextSeq("h1");
        await H1Entry.create({
          serialNo,
          orderId: String(order._id),
          pid: it.pid,
          invoiceNo: order.invoiceNo || "",
          supplyDate: new Date(),
          prescriberName: order.prescriberName || "See attached prescription",
          prescriberAddress: order.prescriberAddress || "",
          patientName: order.name || "",
          patientAddress: order.address || "",
          medicineName: it.name,
          batchNo: it.batchNo || "",
          expiryDate: it.expiryDate || "",
          qty: it.qty,
          verifiedBy: order.rxVerifiedBy,
        });
        h1Added++;
      }
    }
  }
  return { ok: true, h1Added };
}

export async function listH1Entries({ from, to } = {}) {
  const filter = {};
  if (from || to) {
    filter.supplyDate = {};
    if (from) filter.supplyDate.$gte = new Date(from);
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      filter.supplyDate.$lte = end;
    }
  }
  return many(H1Entry.find(filter).sort({ serialNo: -1 }).limit(1000));
}

export async function modifyOrderItems(id, requestedItems = [], { reason = "", discount, actor = "admin" } = {}) {
  const o = await Order.findById(id).lean();
  if (!o) return { error: "Order not found.", status: 404 };
  if (o.status === "Cancelled") return { error: "Cancelled orders cannot be edited.", status: 400 };
  if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
    return { error: "To remove every item from this bill, cancel the entire order instead.", status: 400 };
  }

  const oldItems = Array.isArray(o.items) ? o.items : [];
  const oldLineMap = new Map();
  for (const it of oldItems) {
    oldLineMap.set(`${it.pid}:${it.sellMode === "LOOSE" ? "LOOSE" : "PACK"}`, it);
  }

  const allPids = [
    ...new Set([
      ...oldItems.map((it) => String(it.pid)).filter(Boolean),
      ...requestedItems.map((it) => String(it.pid)).filter(Boolean),
    ]),
  ];

  const prodDocs = await Product.find({ _id: { $in: allPids } }).lean();
  const prodMap = new Map(prodDocs.map((p) => [String(p._id), p]));
  const packSizeOf = (pid) => Math.max(1, Math.floor(Number(prodMap.get(String(pid))?.unitsPerPack || 1)));

  const oldUnitsMap = new Map();
  for (const it of oldItems) {
    const pid = String(it.pid || "");
    if (!pid) continue;
    const ps = packSizeOf(pid);
    const u = it.sellMode === "LOOSE" && ps > 1 ? Number(it.qty || 0) : Number(it.qty || 0) * ps;
    oldUnitsMap.set(pid, (oldUnitsMap.get(pid) || 0) + u);
  }

  const finalItems = [];
  const newUnitsMap = new Map();
  for (const req of requestedItems) {
    const pid = String(req.pid || "");
    const qty = Math.floor(Number(req.qty || 0));
    if (!pid || qty <= 0) continue;
    const p = prodMap.get(pid);
    const modeReq = req.sellMode === "LOOSE" ? "LOOSE" : "PACK";
    const prev = oldLineMap.get(`${pid}:${modeReq}`);

    if (!p && !prev) return { error: `Product not found (${pid}).`, status: 404 };
    const ps = packSizeOf(pid);
    const isLoose = modeReq === "LOOSE" && ps > 1 && (prev?.sellMode === "LOOSE" || Boolean(p?.allowLooseSale));
    const mode = isLoose ? "LOOSE" : "PACK";

    if (prev) {
      finalItems.push({ ...prev, qty, sellMode: mode });
    } else {
      const basePrice = Number(p.price);
      const baseMrp = Number(p.mrp ?? basePrice);
      const unitLabel = isLoose ? p.unitLabel || "Unit" : "Pack";
      finalItems.push({
        pid: String(p._id),
        name: isLoose ? `${p.name} (Loose ${unitLabel})` : p.name,
        genericName: p.genericName || "",
        manufacturer: p.manufacturer || "",
        packSize: isLoose ? `1 ${unitLabel} (of ${ps})` : p.packSize || "",
        batchNo: p.batchNo || "",
        expiryDate: p.expiryDate || "",
        hsn: p.hsn || "3004",
        gstRate: Number(p.gstRate ?? 12),
        mrp: isLoose ? Math.round((baseMrp / ps) * 100) / 100 : baseMrp,
        price: isLoose ? Math.round((basePrice / ps) * 100) / 100 : basePrice,
        qty,
        sellMode: mode,
        unitLabel,
        schedule: p.schedule || (p.rx ? "H" : "OTC"),
      });
    }
    const u = isLoose ? qty : qty * ps;
    newUnitsMap.set(pid, (newUnitsMap.get(pid) || 0) + u);
  }

  if (!finalItems.length) {
    return { error: "To remove every item from this bill, cancel the entire order instead.", status: 400 };
  }

  // Apply stock deltas with optimistic snapshot rollback
  const snapshots = [];
  for (const pid of allPids) {
    const p = prodMap.get(pid);
    if (!p) continue;
    const delta = (newUnitsMap.get(pid) || 0) - (oldUnitsMap.get(pid) || 0);
    if (delta === 0) continue;
    const ps = packSizeOf(pid);
    const curStock = Math.max(0, Number(p.stock || 0));
    const curLoose = Math.max(0, Number(p.looseUnits || 0));
    const totalAfter = curStock * ps + curLoose - delta;
    if (totalAfter < 0) {
      for (const s of snapshots) {
        await Product.updateOne({ _id: s.pid }, { $set: { stock: s.stock, looseUnits: s.looseUnits } });
      }
      return { error: `Insufficient stock for "${p.name}". Only ${curStock * ps + curLoose} unit(s) available.`, status: 409 };
    }
    await Product.updateOne(
      { _id: pid },
      { $set: { stock: Math.floor(totalAfter / ps), looseUnits: totalAfter % ps } }
    );
    snapshots.push({ pid, stock: curStock, looseUnits: curLoose });
  }

  const oldTotal = Number(o.total || 0);
  const subtotal = Math.round(finalItems.reduce((s, i) => s + Number(i.price) * i.qty, 0) * 100) / 100;
  const rawDisc = discount !== undefined && discount !== null && discount !== "" ? Number(discount) : Number(o.discount || 0);
  const nextDiscount = Number.isFinite(rawDisc) ? Math.max(0, Math.min(subtotal, Math.round(rawDisc * 100) / 100)) : 0;
  const deliveryFee = o.source === "POS" ? 0 : Number(o.deliveryFee || 0);
  const total = Math.max(0, Math.round((subtotal - nextDiscount + deliveryFee) * 100) / 100);
  const ratio = subtotal > 0 ? Math.max(0, subtotal - nextDiscount) / subtotal : 0;
  const gstAmount =
    Math.round(
      finalItems.reduce((s, i) => {
        const line = Number(i.price) * i.qty * ratio;
        return s + (Number(i.gstRate || 0) > 0 ? line - line / (1 + Number(i.gstRate) / 100) : 0);
      }, 0) * 100
    ) / 100;
  const cashReceived = Number(o.cashReceived || 0);
  const changeReturned =
    o.paymentMethod === "Cash" && cashReceived > 0
      ? Math.max(0, Math.round((cashReceived - total) * 100) / 100)
      : 0;
  const rxRequired = finalItems.some((i) => (i.schedule || "OTC") !== "OTC");

  const diffParts = [];
  const newLineMap = new Map(finalItems.map((it) => [`${it.pid}:${it.sellMode}`, it]));
  for (const [k, oldIt] of oldLineMap.entries()) {
    const nIt = newLineMap.get(k);
    if (!nIt) diffParts.push(`Returned ${oldIt.qty}× ${oldIt.name}`);
    else if (nIt.qty < oldIt.qty) diffParts.push(`Returned ${oldIt.qty - nIt.qty}× ${oldIt.name}`);
    else if (nIt.qty > oldIt.qty) diffParts.push(`Added ${nIt.qty - oldIt.qty}× ${oldIt.name}`);
  }
  for (const [k, nIt] of newLineMap.entries()) {
    if (!oldLineMap.has(k)) diffParts.push(`Added ${nIt.qty}× ${nIt.name}`);
  }
  const cleanReason = String(reason || "").trim().slice(0, 160);
  const noteText =
    `Bill edited: ${diffParts.length ? diffParts.join("; ") : "Discount/items adjusted"}. ` +
    `Total ₹${oldTotal.toFixed(2)} → ₹${total.toFixed(2)}` +
    (cleanReason ? ` (${cleanReason})` : "");

  await Order.updateOne(
    { _id: id },
    {
      $set: {
        items: finalItems,
        subtotal,
        discount: nextDiscount,
        gstAmount,
        total,
        changeReturned,
        rxRequired,
        trackingNote: noteText.slice(0, 300),
      },
      $push: {
        trackingHistory: {
          status: o.status,
          note: noteText,
          by: String(actor || "admin").slice(0, 100),
          at: new Date(),
        },
      },
    }
  );
  await Settings.updateOne({ _key: "operations" }, { $set: { stockLastUpdatedAt: new Date() } }, { upsert: true });
  return {
    ok: true,
    oldTotal,
    newTotal: total,
    diff: Math.round((total - oldTotal) * 100) / 100,
    summary: noteText,
  };
}
