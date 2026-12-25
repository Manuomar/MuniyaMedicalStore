import { newId, nextSeq, parseJson, q, tx } from "./connection";
import { DEFAULT_SETTINGS, POLICY_VERSION, SCHEDULES } from "../../constants";
import { indianFY } from "../../validate";

const mapOrder = (r) => ({
  _id: r.id,
  invoiceNo: r.invoice_no,
  email: r.email,
  name: r.name,
  phone: r.phone,
  address: r.address,
  items: parseJson(r.items, []),
  subtotal: Number(r.subtotal),
  discount: Number(r.discount || 0),
  gstAmount: Number(r.gst_amount),
  deliveryFee: Number(r.delivery_fee),
  total: Number(r.total),
  source: r.source || "ONLINE",
  paymentMethod: r.payment_method,
  paymentStatus: r.payment_status || (r.source === "POS" ? "Paid" : "Pending"),
  paymentRef: r.payment_ref || "",
  cashReceived: Number(r.cash_received || 0),
  changeReturned: Number(r.change_returned || 0),
  rxRequired: Boolean(r.rx_required),
  rxFile: r.rx_id ? { id: r.rx_id, type: r.rx_type } : undefined,
  rxStatus: r.rx_status,
  rxNote: r.rx_note || "",
  rxVerifiedBy: r.rx_verified_by || "",
  rxVerifiedAt: r.rx_verified_at,
  prescriberName: r.prescriber_name || "",
  prescriberAddress: r.prescriber_address || "",
  trackingNote: r.tracking_note || "",
  trackingHistory: parseJson(r.tracking_history, []),
  consentAt: r.consent_at,
  consentVersion: r.consent_version,
  status: r.status,
  createdAt: r.created_at,
});

export const createOrder = (info, list, settings = DEFAULT_SETTINGS) =>
  tx(async (c) => {
    const items = [];
    for (const i of [...list].sort((a, b) => a.id.localeCompare(b.id))) {
      const [chkRows] = await c.execute("SELECT * FROM products WHERE id=? AND active=1 FOR UPDATE", [i.id]);
      const chk = chkRows[0];
      if (!chk) return { error: "One or more selected products are unavailable." };
      if (!SCHEDULES[chk.schedule]?.onlineAllowed) {
        return { error: `${chk.name} (Schedule X) is available in-store only.` };
      }
      if (Number(chk.stock) < i.qty) return { error: `Insufficient stock for ${chk.name}.` };
      await c.execute("UPDATE products SET stock = stock - ? WHERE id=?", [i.qty, i.id]);
      items.push({
        pid: chk.id,
        name: chk.name,
        genericName: chk.generic_name,
        manufacturer: chk.manufacturer,
        packSize: chk.pack_size,
        batchNo: chk.batch_no,
        expiryDate: chk.expiry_date,
        hsn: chk.hsn,
        gstRate: Number(chk.gst_rate),
        mrp: Number(chk.mrp),
        price: Number(chk.price),
        qty: i.qty,
        schedule: chk.schedule,
      });
    }

    const subtotal = Math.round(items.reduce((s, i) => s + i.price * i.qty, 0) * 100) / 100;
    const minOrder = Number(settings?.minOrderValue || 0);
    if (minOrder > 0 && subtotal < minOrder) return { error: `Minimum order value is ₹${minOrder}.` };

    const gstAmount =
      Math.round(
        items.reduce((s, i) => {
          const line = i.price * i.qty;
          return s + (i.gstRate > 0 ? line - line / (1 + i.gstRate / 100) : 0);
        }, 0) * 100
      ) / 100;
    const freeAbove = Number(settings?.freeDeliveryAbove ?? 499);
    const feeBase = Number(settings?.deliveryFee ?? 30);
    const deliveryFee = freeAbove > 0 && subtotal >= freeAbove ? 0 : feeBase;
    const total = Math.round((subtotal + deliveryFee) * 100) / 100;

    const fy = indianFY();
    const seq = await nextSeq(`inv:${fy}`, c);
    const invoiceNo = `MMS/${fy}/${String(seq).padStart(4, "0")}`;
    const rxRequired = items.some((i) => i.schedule !== "OTC");
    const id = newId();

    await c.execute(
      `INSERT INTO orders (id,invoice_no,email,name,phone,address,items,subtotal,discount,gst_amount,delivery_fee,total,
        source,payment_method,payment_status,rx_required,rx_id,rx_type,rx_status,prescriber_name,prescriber_address,
        tracking_note,tracking_history,consent_version,status)
       VALUES (?,?,?,?,?,?,?,?,0,?,?,?,'ONLINE','COD','Pending',?,?,?,?,?,?,?,?,?,?)`,
      [
        id,
        invoiceNo,
        info.email,
        info.name,
        info.phone,
        info.address,
        JSON.stringify(items),
        subtotal,
        gstAmount,
        deliveryFee,
        total,
        rxRequired ? 1 : 0,
        info.rxFile?.id || null,
        info.rxFile?.type || null,
        rxRequired ? "Pending" : "Not Required",
        info.prescriberName || "",
        info.prescriberAddress || "",
        rxRequired
          ? "Order placed. Waiting for registered pharmacist verification."
          : "Order placed. Preparing items for dispatch.",
        JSON.stringify([
          {
            status: rxRequired ? "Awaiting Rx" : "Pending",
            note: rxRequired
              ? "Order received with prescription upload."
              : "Order received (OTC — Cash on Delivery).",
            by: info.email || "customer",
            at: new Date().toISOString(),
          },
        ]),
        POLICY_VERSION,
        rxRequired ? "Awaiting Rx" : "Pending",
      ]
    );
    return { id, invoiceNo, total };
  });

export const createCounterSale = (info, list, actor = "admin") =>
  tx(async (c) => {
    const items = [];
    for (const i of [...list].sort((a, b) => a.id.localeCompare(b.id))) {
      const [chkRows] = await c.execute("SELECT * FROM products WHERE id=? FOR UPDATE", [i.id]);
      const chk = chkRows[0];
      if (!chk) return { error: "One or more selected products were not found." };
      const packSize = Math.max(1, Math.floor(Number(chk.units_per_pack || 1)));
      const isLoose = i.sellMode === "LOOSE" && Boolean(chk.allow_loose_sale) && packSize > 1;
      const curStock = Math.max(0, Math.floor(Number(chk.stock || 0)));
      const curLoose = Math.max(0, Math.floor(Number(chk.loose_units || 0)));
      const totalAvail = curStock * packSize + curLoose;
      const deduct = isLoose ? i.qty : i.qty * packSize;
      if (totalAvail < deduct) {
        return {
          error: isLoose
            ? `Insufficient stock for ${chk.name}. Only ${totalAvail} ${chk.unit_label || "unit"}(s) left.`
            : `Insufficient stock for ${chk.name}. Only ${curStock} full pack(s) left.`,
        };
      }
      const nextTotal = totalAvail - deduct;
      const nextStock = Math.floor(nextTotal / packSize);
      const nextLoose = nextTotal % packSize;
      await c.execute("UPDATE products SET stock = ?, loose_units = ? WHERE id=?", [
        nextStock,
        nextLoose,
        i.id,
      ]);
      const baseMrp = Number(chk.mrp);
      const basePrice = Number(chk.price);
      const unitMrp = isLoose ? Math.round((baseMrp / packSize) * 100) / 100 : baseMrp;
      const unitPrice = isLoose ? Math.round((basePrice / packSize) * 100) / 100 : basePrice;
      const unitLabel = isLoose ? chk.unit_label || "Unit" : "Pack";
      items.push({
        pid: chk.id,
        name: isLoose ? `${chk.name} (Loose ${unitLabel})` : chk.name,
        genericName: chk.generic_name,
        manufacturer: chk.manufacturer,
        packSize: isLoose ? `1 ${unitLabel} (of ${packSize})` : chk.pack_size,
        batchNo: chk.batch_no,
        expiryDate: chk.expiry_date,
        hsn: chk.hsn,
        gstRate: Number(chk.gst_rate),
        mrp: unitMrp,
        price: unitPrice,
        qty: i.qty,
        sellMode: isLoose ? "LOOSE" : "PACK",
        unitLabel,
        schedule: chk.schedule,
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
    const seq = await nextSeq(`inv:${fy}`, c);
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
    const id = newId();

    await c.execute(
      `INSERT INTO orders (id,invoice_no,email,name,phone,address,items,subtotal,discount,gst_amount,delivery_fee,total,
        source,payment_method,payment_status,payment_ref,cash_received,change_returned,rx_required,rx_status,
        rx_verified_by,rx_verified_at,prescriber_name,prescriber_address,tracking_note,tracking_history,consent_version,status)
       VALUES (?,?,?,?,?,?,?,?,?,?,0,?,'POS',?,'Paid',?,?,?,?,?,?,NOW(),?,?,?,?,?,'Delivered')`,
      [
        id,
        invoiceNo,
        "walk-in@counter.local",
        info.name || "Walk-in Customer",
        info.phone || "",
        info.address || "Over-the-Counter Sale",
        JSON.stringify(items),
        subtotal,
        discount,
        gstAmount,
        total,
        payMethod,
        paymentRef,
        cashReceived,
        changeReturned,
        rxRequired ? 1 : 0,
        rxRequired ? "Verified" : "Not Required",
        rxRequired ? actor : "",
        info.prescriberName || "",
        info.prescriberAddress || "",
        `Counter sale completed (${payMethod}${paymentRef ? ` · Ref: ${paymentRef}` : ""}).`,
        JSON.stringify([
          {
            status: "Delivered",
            note: `Over-the-counter sale recorded (${payMethod}${paymentRef ? ` · Ref: ${paymentRef}` : ""}).`,
            by: actor,
            at: new Date().toISOString(),
          },
        ]),
        POLICY_VERSION,
      ]
    );

    for (const it of items.filter((x) => x.schedule === "H1")) {
      const serialNo = await nextSeq("h1", c);
      await c.execute(
        `INSERT INTO h1_register (id,serial_no,order_id,pid,invoice_no,prescriber_name,prescriber_address,
          patient_name,patient_address,medicine_name,batch_no,expiry_date,qty,verified_by)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          newId(),
          serialNo,
          id,
          it.pid,
          invoiceNo,
          info.prescriberName || "Walk-in prescription",
          info.prescriberAddress || "",
          info.name || "Walk-in Customer",
          info.address || "Counter sale",
          it.name,
          it.batchNo || "",
          it.expiryDate || "",
          it.qty,
          actor,
        ]
      );
    }

    return {
      id,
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
  });

export async function listOrders({ status, source, paymentMethod } = {}) {
  const clauses = [];
  const args = [];
  if (status && status !== "All") {
    clauses.push("status=?");
    args.push(status);
  }
  if (source && source !== "All") {
    clauses.push("source=?");
    args.push(source);
  }
  if (paymentMethod && paymentMethod !== "All") {
    clauses.push("payment_method=?");
    args.push(paymentMethod);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  return (await q(`SELECT * FROM orders ${where} ORDER BY created_at DESC LIMIT 500`, args)).map(mapOrder);
}

export const ordersFor = async (email) =>
  (await q("SELECT * FROM orders WHERE email=? ORDER BY created_at DESC", [email])).map(mapOrder);

export const getOrder = async (id) => {
  const rows = await q("SELECT * FROM orders WHERE id=?", [id]);
  return rows[0] ? mapOrder(rows[0]) : null;
};

export const setStatus = (id, status, { note = "", actor = "admin" } = {}) =>
  tx(async (c) => {
    const [rows] = await c.execute("SELECT status, items, tracking_history FROM orders WHERE id=? FOR UPDATE", [id]);
    const o = rows[0];
    if (!o || o.status === "Cancelled") return false;
    const cleanNote = String(note || "").trim().slice(0, 300);
    const history = [...parseJson(o.tracking_history, [])];
    history.push({
      status,
      note: cleanNote || `Order marked as ${status}.`,
      by: String(actor || "admin").slice(0, 100),
      at: new Date().toISOString(),
    });
    await c.execute("UPDATE orders SET status=?, tracking_note=?, tracking_history=? WHERE id=?", [
      status,
      cleanNote || `Order marked as ${status}.`,
      JSON.stringify(history),
      id,
    ]);
    if (status === "Cancelled") {
      for (const i of parseJson(o.items, [])) {
        if (i.sellMode === "LOOSE") {
          const [[prod]] = await c.execute(
            "SELECT stock, loose_units, units_per_pack FROM products WHERE id=? FOR UPDATE",
            [i.pid]
          );
          if (!prod) continue;
          const packSize = Math.max(1, Math.floor(Number(prod.units_per_pack || 1)));
          const totalAfter =
            Math.max(0, Number(prod.stock || 0)) * packSize +
            Math.max(0, Number(prod.loose_units || 0)) +
            Math.max(0, Math.floor(Number(i.qty || 0)));
          await c.execute("UPDATE products SET stock=?, loose_units=? WHERE id=?", [
            Math.floor(totalAfter / packSize),
            totalAfter % packSize,
            i.pid,
          ]);
        } else {
          await c.execute("UPDATE products SET stock = stock + ? WHERE id=?", [i.qty, i.pid]);
        }
      }
    }
    return true;
  });

export const updateOrderPayment = (
  id,
  { paymentMethod, paymentStatus, paymentRef = "", actor = "admin" } = {}
) =>
  tx(async (c) => {
    const [rows] = await c.execute("SELECT status, tracking_history FROM orders WHERE id=? FOR UPDATE", [id]);
    const o = rows[0];
    if (!o || o.status === "Cancelled") return false;
    const method = ["Cash", "UPI", "Card", "COD"].includes(paymentMethod) ? paymentMethod : "Cash";
    const status = ["Paid", "Pending"].includes(paymentStatus) ? paymentStatus : "Paid";
    const cleanRef = method === "Cash" || method === "COD" ? "" : String(paymentRef || "").trim().slice(0, 80);
    const history = [...parseJson(o.tracking_history, [])];
    history.push({
      status: `Payment ${status}`,
      note: `Payment updated to ${method} (${status})${cleanRef ? ` · Ref: ${cleanRef}` : ""}.`,
      by: String(actor || "admin").slice(0, 100),
      at: new Date().toISOString(),
    });
    await c.execute(
      "UPDATE orders SET payment_method=?, payment_status=?, payment_ref=?, tracking_history=? WHERE id=?",
      [method, status, cleanRef, JSON.stringify(history), id]
    );
    return true;
  });

export const removeOrder = (id) =>
  tx(async (c) => {
    const [rows] = await c.execute("SELECT status FROM orders WHERE id=? FOR UPDATE", [id]);
    if (!rows[0]) return { error: "Order not found." };
    if (rows[0].status !== "Cancelled") {
      return { error: "Only cancelled orders can be deleted to preserve audit integrity." };
    }
    const [h1] = await c.execute("SELECT id FROM h1_register WHERE order_id=? LIMIT 1", [id]);
    if (h1.length) {
      return { error: "Orders linked to the Schedule H1 Register cannot be deleted (3-year rule)." };
    }
    await c.execute("DELETE FROM orders WHERE id=?", [id]);
    return { ok: true };
  });

export const verifyOrderRx = (id, { rxStatus, rxNote, verifiedBy, itemBatches }) =>
  tx(async (c) => {
    const [rows] = await c.execute("SELECT * FROM orders WHERE id=? FOR UPDATE", [id]);
    const o = rows[0];
    if (!o || o.status === "Cancelled") return { error: "This order cannot be updated." };
    const items = [...parseJson(o.items, [])];
    if (Array.isArray(itemBatches)) {
      for (const upd of itemBatches) {
        const t = items.find((it) => it.pid === upd.pid);
        if (t) {
          if (typeof upd.batchNo === "string") t.batchNo = upd.batchNo.trim().slice(0, 40).toUpperCase();
          if (typeof upd.expiryDate === "string") t.expiryDate = upd.expiryDate.trim().slice(0, 10);
        }
      }
    }
    const nextStatus = rxStatus === "Verified" && o.status === "Awaiting Rx" ? "Processing" : o.status;
    const history = [...parseJson(o.tracking_history, [])];
    history.push({
      status: `Rx ${rxStatus}`,
      note: String(rxNote || "").slice(0, 400) || `Prescription ${rxStatus.toLowerCase()} by pharmacist.`,
      by: String(verifiedBy || "").slice(0, 100),
      at: new Date().toISOString(),
    });
    await c.execute(
      `UPDATE orders SET items=?, rx_status=?, rx_note=?, rx_verified_by=?, rx_verified_at=NOW(), status=?, tracking_note=?, tracking_history=? WHERE id=?`,
      [
        JSON.stringify(items),
        rxStatus,
        String(rxNote || "").slice(0, 400),
        String(verifiedBy || "").slice(0, 100),
        nextStatus,
        String(rxNote || "").slice(0, 300) || `Prescription ${rxStatus.toLowerCase()}.`,
        JSON.stringify(history),
        id,
      ]
    );
    let h1Added = 0;
    if (rxStatus === "Verified") {
      for (const it of items.filter((x) => x.schedule === "H1")) {
        const [exists] = await c.execute("SELECT id FROM h1_register WHERE order_id=? AND pid=?", [id, it.pid]);
        if (!exists.length) {
          const serialNo = await nextSeq("h1", c);
          await c.execute(
            `INSERT INTO h1_register (id,serial_no,order_id,pid,invoice_no,prescriber_name,prescriber_address,
              patient_name,patient_address,medicine_name,batch_no,expiry_date,qty,verified_by)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
            [
              newId(),
              serialNo,
              id,
              it.pid,
              o.invoice_no || "",
              o.prescriber_name || "See attached prescription",
              o.prescriber_address || "",
              o.name || "",
              o.address || "",
              it.name,
              it.batchNo || "",
              it.expiryDate || "",
              it.qty,
              String(verifiedBy || "").slice(0, 100),
            ]
          );
          h1Added++;
        }
      }
    }
    return { ok: true, h1Added };
  });

export async function listH1Entries({ from, to } = {}) {
  const clauses = [];
  const args = [];
  if (from) {
    clauses.push("supply_date >= ?");
    args.push(new Date(from));
  }
  if (to) {
    const end = new Date(to);
    end.setHours(23, 59, 59, 999);
    clauses.push("supply_date <= ?");
    args.push(end);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = await q(`SELECT * FROM h1_register ${where} ORDER BY serial_no DESC LIMIT 1000`, args);
  return rows.map((r) => ({
    _id: r.id,
    serialNo: r.serial_no,
    orderId: r.order_id,
    invoiceNo: r.invoice_no,
    supplyDate: r.supply_date,
    prescriberName: r.prescriber_name,
    prescriberAddress: r.prescriber_address,
    patientName: r.patient_name,
    patientAddress: r.patient_address,
    medicineName: r.medicine_name,
    batchNo: r.batch_no,
    expiryDate: r.expiry_date,
    qty: r.qty,
    verifiedBy: r.verified_by,
  }));
}
