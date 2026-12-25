import { csvCell } from "./validate.js";

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

const escXml = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const safeSheetText = (v) => {
  const s = String(v ?? "").replace(/\r?\n/g, " ");
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
};

export const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const PAN_RE = /^[A-Z]{5}\d{4}[A-Z]$/;

export function isValidGstin(gstin) {
  const s = String(gstin || "").trim().toUpperCase();
  if (!s || s.includes("XXXXX")) return false;
  return GSTIN_RE.test(s);
}

export function isValidPan(pan) {
  const s = String(pan || "").trim().toUpperCase();
  if (!s || s.includes("XXXXX")) return false;
  return PAN_RE.test(s);
}

// Indian state code from first 2 digits of GSTIN (default 09 = Uttar Pradesh)
export function stateCodeFromGstin(gstin) {
  const s = String(gstin || "").trim().toUpperCase();
  return /^\d{2}/.test(s) ? s.slice(0, 2) : "09";
}

// Convert YYYY-MM-DD to MMYYYY (GST Portal filing period format)
export function filingPeriodFromDate(isoDate) {
  const m = /^(\d{4})-(\d{2})/.exec(String(isoDate || ""));
  if (m) return `${m[2]}${m[1]}`;
  const now = new Date();
  return `${String(now.getMonth() + 1).padStart(2, "0")}${now.getFullYear()}`;
}

// Derive Indian Financial Year (Apr–Mar) & Assessment Year
export function getFinancialYearInfo(isoDate) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(isoDate || ""));
  const year = m ? Number(m[1]) : new Date().getFullYear();
  const month = m ? Number(m[2]) : new Date().getMonth() + 1;
  const fyStart = month >= 4 ? year : year - 1;
  const fyEnd = fyStart + 1;
  const ayStart = fyEnd;
  const ayEnd = ayStart + 1;
  return {
    fyStart,
    fyEnd,
    fyLabel: `FY ${fyStart}-${String(fyEnd).slice(-2)}`,
    ayLabel: `AY ${ayStart}-${String(ayEnd).slice(-2)}`,
  };
}

// Convert timestamp to IST YYYY-MM-DD
function istDateKey(val) {
  const dt = new Date(val);
  if (Number.isNaN(dt.getTime())) return "";
  const ist = new Date(dt.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

// Days covered by [from, to] inclusive (for annualized turnover estimate)
function daysInRange(from, to, ordersInRange) {
  if (from && to) {
    const a = new Date(`${from}T00:00:00Z`).getTime();
    const b = new Date(`${to}T00:00:00Z`).getTime();
    if (Number.isFinite(a) && Number.isFinite(b) && b >= a) {
      return Math.max(1, Math.round((b - a) / 86400000) + 1);
    }
  }
  if (ordersInRange.length >= 2) {
    const times = ordersInRange.map((o) => new Date(o.createdAt).getTime()).filter(Number.isFinite);
    if (times.length >= 2) {
      const span = Math.round((Math.max(...times) - Math.min(...times)) / 86400000) + 1;
      return Math.max(1, span);
    }
  }
  return 365;
}

const isCashPayment = (method) => {
  const m = String(method || "").trim().toLowerCase();
  return m === "cash" || m === "cod";
};

const isDigitalPayment = (method) => {
  const m = String(method || "").trim().toLowerCase();
  return ["upi", "card", "bank", "neft", "rtgs", "imps", "cheque", "online"].includes(m);
};

export function computeGstReport({
  orders = [],
  purchases = [],
  agents = [],
  products = [],
  settings = {},
  from,
  to,
}) {
  const fromDate = from ? new Date(`${from}T00:00:00+05:30`) : null;
  const toDate = to ? new Date(`${to}T23:59:59.999+05:30`) : null;

  const fyInfo = getFinancialYearInfo(from || to || new Date().toISOString().slice(0, 10));

  const agentMap = new Map();
  for (const a of agents) {
    if (a?._id) agentMap.set(String(a._id), a);
  }

  // Filter sales orders in range (keep cancelled separately for doc_issue count)
  const ordersInRange = orders.filter((o) => {
    const dt = new Date(o.createdAt);
    if (Number.isNaN(dt.getTime())) return false;
    if (fromDate && dt < fromDate) return false;
    if (toDate && dt > toDate) return false;
    return true;
  });

  const activeOrders = ordersInRange.filter((o) => o.status !== "Cancelled");
  const cancelledOrders = ordersInRange.filter((o) => o.status === "Cancelled");

  // Track edited/returned bills from trackingHistory for CA review
  const editedOrders = activeOrders.filter((o) =>
    Array.isArray(o.trackingHistory) &&
    o.trackingHistory.some((h) =>
      /edit|return|modif|refund|adjust|credit/i.test(String(h?.note || h?.status || ""))
    )
  );

  // Filter purchase bills in range (billDate is YYYY-MM-DD)
  const purchasesInRange = purchases.filter((b) => {
    const d = String(b.billDate || "");
    if (!d) return false;
    if (from && d < from) return false;
    if (to && d > to) return false;
    return true;
  });

  const rateMap = new Map(); // rate -> { rate, taxable, cgst, sgst, igst, totalTax, gross }
  const hsnB2cMap = new Map(); // hsn|rate -> { hsn, desc, qty, taxable, rate, cgst, sgst, igst, total }

  const addRate = (rate, taxable, tax, gross) => {
    const r = Number(rate || 0);
    const cur = rateMap.get(r) || { rate: r, taxable: 0, cgst: 0, sgst: 0, igst: 0, totalTax: 0, gross: 0 };
    cur.taxable += taxable;
    cur.cgst += tax / 2;
    cur.sgst += tax / 2;
    cur.totalTax += tax;
    cur.gross += gross;
    rateMap.set(r, cur);
  };

  const addHsn = (hsn, name, qty, taxable, rate, tax, gross) => {
    const code = String(hsn || "3004").trim().toUpperCase() || "3004";
    const r = Number(rate || 0);
    const key = `${code}|${r}`;
    const cur = hsnB2cMap.get(key) || {
      hsn: code,
      desc: name || "Pharmaceutical Goods",
      qty: 0,
      taxable: 0,
      rate: r,
      cgst: 0,
      sgst: 0,
      igst: 0,
      total: 0,
    };
    cur.qty += Number(qty || 0);
    cur.taxable += taxable;
    cur.cgst += tax / 2;
    cur.sgst += tax / 2;
    cur.total += gross;
    hsnB2cMap.set(key, cur);
  };

  const salesRegister = [];
  let outTaxable = 0; // Taxable supplies (> 0% GST) -> GSTR-3B 3.1(a)
  let outExempt = 0; // Nil/Exempt supplies (0% GST) -> GSTR-3B 3.1(c)
  let outCgst = 0;
  let outSgst = 0;
  let outTotalTax = 0;
  let outGross = 0;
  let outDelivery = 0;
  let outDiscount = 0;

  const channelTotals = {
    POS: { count: 0, total: 0 },
    ONLINE: { count: 0, total: 0 },
  };
  const paymentTotals = { Cash: 0, UPI: 0, Card: 0, COD: 0 };

  let cashReceipts = 0;
  let digitalReceipts = 0;
  let unsettledCod = 0;
  const debtors = []; // Unpaid / Pending COD orders -> Sundry Debtors

  // Section 269ST tracker: Cash receipts grouped by (customer phone/name, IST date)
  const cashReceiptDayMap = new Map();
  const section269stSingleAlerts = [];

  // Sort oldest-first for chronological CA register & invoice range
  const sortedActive = [...activeOrders].sort(
    (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
  );

  for (const o of sortedActive) {
    const items = Array.isArray(o.items) ? o.items : [];
    const itemsSum = items.reduce((s, i) => s + Number(i.price || 0) * Number(i.qty || 0), 0);
    const discount = Number(o.discount || 0);
    const deliveryFee = Number(o.deliveryFee || 0);
    const discRatio = itemsSum > 0 ? Math.max(0, itemsSum - discount) / itemsSum : 0;

    let invTaxable = 0;
    let invExempt = 0;
    let invTax = 0;
    let invGross = 0;

    for (const it of items) {
      const rate = Number(it.gstRate ?? 12);
      const lineGross = Number(it.price || 0) * Number(it.qty || 0) * discRatio;
      const lineTaxable = rate > 0 ? lineGross / (1 + rate / 100) : lineGross;
      const lineTax = lineGross - lineTaxable;

      if (rate > 0) {
        invTaxable += lineTaxable;
      } else {
        invExempt += lineTaxable;
      }
      invTax += lineTax;
      invGross += lineGross;

      addRate(rate, lineTaxable, lineTax, lineGross);
      addHsn(it.hsn || "3004", it.name, it.qty, lineTaxable, rate, lineTax, lineGross);
    }

    const total = Number(o.total ?? invGross + deliveryFee);
    outTaxable += invTaxable;
    outExempt += invExempt;
    outCgst += invTax / 2;
    outSgst += invTax / 2;
    outTotalTax += invTax;
    outGross += total;
    outDelivery += deliveryFee;
    outDiscount += discount;

    const ch = o.source === "POS" ? "POS" : "ONLINE";
    channelTotals[ch].count += 1;
    channelTotals[ch].total += total;

    const pm = o.paymentMethod || "COD";
    const payStatus = o.paymentStatus || (ch === "POS" ? "Paid" : "Pending");
    paymentTotals[pm] = (paymentTotals[pm] || 0) + total;

    const invDate = istDateKey(o.createdAt);
    const invNo = o.invoiceNo || String(o._id).slice(-8);

    if (isDigitalPayment(pm)) {
      digitalReceipts += total;
    } else if (pm === "Cash" || (pm === "COD" && payStatus === "Paid")) {
      cashReceipts += total;
    } else if (pm === "COD" && payStatus !== "Paid") {
      unsettledCod += total;
    }

    // Track Sundry Debtors (unpaid orders)
    if (payStatus !== "Paid") {
      debtors.push({
        invoiceNo: invNo,
        date: invDate,
        customerName: o.name || "Customer",
        phone: o.phone || "",
        channel: ch === "POS" ? "Counter (POS)" : "Online",
        paymentMethod: pm,
        status: o.status,
        amountDue: round2(total),
      });
    }

    // Section 269ST check (cash receipt >= ₹2,00,000)
    if (pm === "Cash" || (pm === "COD" && payStatus === "Paid")) {
      if (total >= 200000) {
        section269stSingleAlerts.push({
          type: "Single Cash Invoice >= ₹2,00,000",
          date: invDate,
          party: o.name || "Walk-in Customer",
          phone: o.phone || "",
          refs: invNo,
          amount: round2(total),
          penaltyRisk: round2(total),
        });
      }
      const customerKey = `${String(o.phone || o.name || "walkin").trim().toLowerCase()}|${invDate}`;
      const cur = cashReceiptDayMap.get(customerKey) || {
        date: invDate,
        party: o.name || "Walk-in Customer",
        phone: o.phone || "",
        refs: [],
        amount: 0,
      };
      cur.refs.push(invNo);
      cur.amount += total;
      cashReceiptDayMap.set(customerKey, cur);
    }

    const wasEdited = editedOrders.includes(o);

    salesRegister.push({
      invoiceNo: invNo,
      date: invDate,
      channel: ch === "POS" ? "Counter (POS)" : "Online",
      customerName: o.name || "Walk-in Customer",
      phone: o.phone || "",
      status: o.status,
      paymentMethod: pm,
      paymentStatus: payStatus,
      paymentRef: o.paymentRef || "",
      itemsCount: items.reduce((s, i) => s + Number(i.qty || 0), 0),
      taxableValue: round2(invTaxable),
      exemptValue: round2(invExempt),
      cgst: round2(invTax / 2),
      sgst: round2(invTax / 2),
      igst: 0,
      totalGst: round2(invTax),
      discount: round2(discount),
      deliveryFee: round2(deliveryFee),
      invoiceTotal: round2(total),
      edited: wasEdited,
    });
  }

  // Merge same-day aggregated cash receipts >= ₹2,00,000 (avoiding exact duplicate single-bill alerts)
  const section269stAlerts = [...section269stSingleAlerts];
  const singleRefs = new Set(section269stSingleAlerts.map((a) => a.refs));
  for (const grp of cashReceiptDayMap.values()) {
    if (grp.amount >= 200000 && grp.refs.length > 1) {
      const refStr = grp.refs.join(", ");
      if (!singleRefs.has(refStr)) {
        section269stAlerts.push({
          type: "Same-Day Cash Receipts >= ₹2,00,000",
          date: grp.date,
          party: grp.party,
          phone: grp.phone,
          refs: refStr,
          amount: round2(grp.amount),
          penaltyRisk: round2(grp.amount),
        });
      }
    }
  }

  // Purchase / Input Tax Credit (ITC) Register + Section 40A(3) + Sundry Creditors + Exempt Inward
  const purchaseRegister = [];
  const purchaseRateMap = new Map();
  let inTaxable = 0;
  let inExempt = 0;
  let inCgst = 0;
  let inSgst = 0;
  let inTotalTax = 0;
  let inGross = 0;
  let inDiscount = 0;
  let verifiedItcCgst = 0;
  let verifiedItcSgst = 0;
  let unverifiedItcCgst = 0;
  let unverifiedItcSgst = 0;
  let missingSupplierGstinBills = 0;

  let cashPayments = 0;
  let totalPurchasePayments = 0;
  const cashPurchaseDayMap = new Map();
  const creditorMap = new Map();

  const sortedPurchases = [...purchasesInRange].sort((a, b) =>
    String(a.billDate || "").localeCompare(String(b.billDate || ""))
  );

  for (const b of sortedPurchases) {
    const ag = b.agentId ? agentMap.get(String(b.agentId)) : null;
    const supplierName = b.agentName || ag?.name || "Direct Supplier";
    const supplierGstin = String(ag?.gstin || "").trim().toUpperCase();
    const gstinOk = isValidGstin(supplierGstin);
    if (!gstinOk) missingSupplierGstinBills += 1;

    const subtotal = Number(b.subtotal || 0);
    const gstAmount = Number(b.gstAmount || 0);
    const discount = Number(b.discount || 0);
    const total = Number(b.total || subtotal + gstAmount - discount);
    const paidAmount = Number(b.paidAmount || 0);
    const balanceDue = Math.max(0, total - paidAmount);
    const pm = b.paymentMethod || "Credit";

    // Separate exempt (0%) vs taxable line items inside purchase bill if present
    let billExempt = 0;
    const items = Array.isArray(b.items) ? b.items : [];
    if (items.length > 0) {
      for (const it of items) {
        const rate = Number(it.gstRate ?? 12);
        const qty = Number(it.qty || 0);
        const lineRate = Number(it.rate ?? it.purchasePrice ?? 0);
        const lineTaxable = qty * lineRate;
        const lineTax = (lineTaxable * rate) / 100;
        if (rate === 0) billExempt += lineTaxable;

        const cur = purchaseRateMap.get(rate) || {
          rate,
          taxable: 0,
          cgst: 0,
          sgst: 0,
          totalTax: 0,
        };
        cur.taxable += lineTaxable;
        cur.cgst += lineTax / 2;
        cur.sgst += lineTax / 2;
        cur.totalTax += lineTax;
        purchaseRateMap.set(rate, cur);
      }
    } else {
      if (gstAmount === 0 && subtotal > 0) billExempt = subtotal;
    }

    inTaxable += subtotal;
    inExempt += billExempt;
    inCgst += gstAmount / 2;
    inSgst += gstAmount / 2;
    inTotalTax += gstAmount;
    inGross += total;
    inDiscount += discount;

    if (gstinOk) {
      verifiedItcCgst += gstAmount / 2;
      verifiedItcSgst += gstAmount / 2;
    } else {
      unverifiedItcCgst += gstAmount / 2;
      unverifiedItcSgst += gstAmount / 2;
    }

    // Track cash vs digital purchase payments for 44AB & 40A(3)
    const effectivePaid = paidAmount > 0 ? paidAmount : pm === "Cash" ? total : 0;
    if (effectivePaid > 0) {
      totalPurchasePayments += effectivePaid;
      if (isCashPayment(pm)) {
        cashPayments += effectivePaid;
        const pKey = `${supplierName.trim().toLowerCase()}|${b.billDate}`;
        const cur = cashPurchaseDayMap.get(pKey) || {
          date: b.billDate,
          supplier: supplierName,
          supplierGstin,
          billNos: [],
          cashPaid: 0,
        };
        cur.billNos.push(b.billNo);
        cur.cashPaid += effectivePaid;
        cashPurchaseDayMap.set(pKey, cur);
      }
    }

    // Sundry Creditors (unpaid supplier balance)
    if (balanceDue > 0.01) {
      const cKey = supplierName.trim().toLowerCase();
      const cur = creditorMap.get(cKey) || {
        supplierName,
        supplierGstin,
        billsCount: 0,
        totalBilled: 0,
        totalPaid: 0,
        balanceDue: 0,
        oldestBillDate: b.billDate,
      };
      cur.billsCount += 1;
      cur.totalBilled += total;
      cur.totalPaid += paidAmount;
      cur.balanceDue += balanceDue;
      if (b.billDate < cur.oldestBillDate) cur.oldestBillDate = b.billDate;
      creditorMap.set(cKey, cur);
    }

    purchaseRegister.push({
      billNo: b.billNo,
      billDate: b.billDate,
      supplierName,
      supplierGstin,
      gstinValid: gstinOk,
      supplierDl: ag?.drugLicenseNo || "",
      itemsCount: items.reduce((s, i) => s + Number(i.qty || 0) + Number(i.freeQty || 0), 0),
      taxableValue: round2(subtotal),
      exemptValue: round2(billExempt),
      cgst: round2(gstAmount / 2),
      sgst: round2(gstAmount / 2),
      igst: 0,
      totalGst: round2(gstAmount),
      discount: round2(discount),
      billTotal: round2(total),
      paidAmount: round2(paidAmount),
      balanceDue: round2(balanceDue),
      paymentStatus: b.paymentStatus || (balanceDue <= 0.01 ? "Paid" : "Pending"),
      paymentMethod: pm,
    });
  }

  // Section 40A(3) violations: single-party single-day cash purchase > ₹10,000
  const section40a3Alerts = [];
  for (const grp of cashPurchaseDayMap.values()) {
    if (grp.cashPaid > 10000) {
      section40a3Alerts.push({
        type: "Cash Purchase > ₹10,000/day (u/s 40A(3))",
        date: grp.date,
        party: grp.supplier,
        gstin: grp.supplierGstin,
        refs: grp.billNos.join(", "),
        amount: round2(grp.cashPaid),
        disallowedRisk: round2(grp.cashPaid),
      });
    }
  }

  // Closing Stock Valuation (ICDS II / Section 44AA) — includes exact loose units!
  const stockValuation = [];
  let closingStockAtCost = 0;
  let closingStockAtMrp = 0;
  let costActualCount = 0;
  let costFallbackCount = 0;

  for (const p of products) {
    const packs = Math.max(0, Number(p.stock || 0));
    const unitsPerPack = Math.max(1, Number(p.unitsPerPack || 1));
    const looseUnits = p.allowLooseSale ? Math.max(0, Number(p.looseUnits || 0)) : 0;
    const totalPacksEquiv = packs + looseUnits / unitsPerPack;
    if (totalPacksEquiv <= 0) continue;

    const mrp = Number(p.mrp || p.price || 0);
    const hasActualCost = p.purchasePrice !== null && p.purchasePrice !== undefined && Number(p.purchasePrice) > 0;
    const hasPtr = p.ptr !== null && p.ptr !== undefined && Number(p.ptr) > 0;
    let costPerPack = 0;
    let costBasis = "Purchase Rate";
    if (hasActualCost) {
      costPerPack = Number(p.purchasePrice);
      costActualCount += 1;
    } else if (hasPtr) {
      costPerPack = Number(p.ptr);
      costBasis = "PTR";
      costActualCount += 1;
    } else {
      // Conservative retail pharmacy fallback (~75% of MRP ex-GST)
      const gRate = Number(p.gstRate ?? 12);
      const mrpExGst = gRate > 0 ? mrp / (1 + gRate / 100) : mrp;
      costPerPack = mrpExGst * 0.78;
      costBasis = "Est. 78% MRP ex-GST";
      costFallbackCount += 1;
    }

    const valCost = totalPacksEquiv * costPerPack;
    const valMrp = totalPacksEquiv * mrp;
    closingStockAtCost += valCost;
    closingStockAtMrp += valMrp;

    stockValuation.push({
      name: p.name,
      hsn: p.hsn || "3004",
      batchNo: p.batchNo || "",
      expiryDate: p.expiryDate || "",
      packs,
      looseUnits,
      unitsPerPack,
      unitLabel: p.unitLabel || "Unit",
      totalPacksEquiv: round2(totalPacksEquiv),
      costPerPack: round2(costPerPack),
      mrpPerPack: round2(mrp),
      costBasis,
      gstRate: Number(p.gstRate ?? 12),
      stockValueCost: round2(valCost),
      stockValueMrp: round2(valMrp),
      active: p.active !== false,
    });
  }

  stockValuation.sort((a, b) => b.stockValueCost - a.stockValueCost);

  const b2csSummary = [...rateMap.values()]
    .sort((a, b) => a.rate - b.rate)
    .map((r) => ({
      rate: r.rate,
      taxableValue: round2(r.taxable),
      cgst: round2(r.cgst),
      sgst: round2(r.sgst),
      igst: 0,
      totalTax: round2(r.totalTax),
      grossValue: round2(r.gross),
    }));

  const purchaseRateSummary = [...purchaseRateMap.values()]
    .sort((a, b) => a.rate - b.rate)
    .map((r) => ({
      rate: r.rate,
      taxableValue: round2(r.taxable),
      cgst: round2(r.cgst),
      sgst: round2(r.sgst),
      totalTax: round2(r.totalTax),
    }));

  const hsnB2cSummary = [...hsnB2cMap.values()]
    .sort((a, b) => a.hsn.localeCompare(b.hsn) || a.rate - b.rate)
    .map((h) => ({
      segment: "B2C (Table 12B)",
      hsn: h.hsn,
      description: h.desc,
      uqc: "OTH-OTHERS",
      qty: round2(h.qty),
      rate: h.rate,
      taxableValue: round2(h.taxable),
      cgst: round2(h.cgst),
      sgst: round2(h.sgst),
      igst: 0,
      totalValue: round2(h.total),
      hsnDigits: h.hsn.replace(/\D/g, "").length,
      digitWarning:
        h.hsn.length < 4
          ? "CRITICAL: <4 digits"
          : h.hsn.length < 6
            ? "Note: 6-digit required if AATO > ₹5 Cr"
            : "",
    }));

  // B2B Table 12A is currently empty for retail B2C-only pharmacy orders
  const hsnB2bSummary = [];

  const allInvNos = ordersInRange
    .map((o) => o.invoiceNo)
    .filter(Boolean)
    .sort();

  const docSummary = {
    nature: "Invoices for outward supply",
    fromSerial: allInvNos[0] || "—",
    toSerial: allInvNos[allInvNos.length - 1] || "—",
    totalNumber: ordersInRange.length,
    cancelled: cancelledOrders.length,
    netIssued: activeOrders.length,
    editedOrReturned: editedOrders.length,
  };

  // Reconciliation checks (GST Portal rejects returns if Table 12 != Table 7 B2CS)
  const b2csTaxableSum = round2(b2csSummary.reduce((s, r) => s + r.taxableValue, 0));
  const b2csTaxSum = round2(b2csSummary.reduce((s, r) => s + r.totalTax, 0));
  const hsnTaxableSum = round2(hsnB2cSummary.reduce((s, h) => s + h.taxableValue, 0));
  const hsnTaxSum = round2(hsnB2cSummary.reduce((s, h) => s + h.cgst + h.sgst + h.igst, 0));
  const taxableDiff = round2(Math.abs(b2csTaxableSum - hsnTaxableSum));
  const taxDiff = round2(Math.abs(b2csTaxSum - hsnTaxSum));
  const shortHsnCount = hsnB2cSummary.filter((h) => h.hsn.length < 4).length;
  const under6HsnCount = hsnB2cSummary.filter((h) => h.hsn.length < 6).length;

  const netCgst = round2(outCgst - inCgst);
  const netSgst = round2(outSgst - inSgst);
  const netGstPayable = round2(outTotalTax - inTotalTax);

  // Income Tax 44AB & 44AD calculations
  const totalSalesExGst = round2(outTaxable + outExempt);
  const totalReceipts = cashReceipts + digitalReceipts;
  const spanDays = daysInRange(from, to, ordersInRange);
  const annualizedTurnover = spanDays < 330 ? round2((totalSalesExGst / spanDays) * 365) : totalSalesExGst;

  const cashReceiptPct = totalReceipts > 0 ? round2((cashReceipts / totalReceipts) * 100) : 0;
  const cashPaymentPct =
    totalPurchasePayments > 0 ? round2((cashPayments / totalPurchasePayments) * 100) : 0;
  const qualifiesFor10Cr = cashReceiptPct <= 5 && cashPaymentPct <= 5;
  const auditThreshold = qualifiesFor10Cr ? 100000000 : 10000000;
  const auditRequired = totalSalesExGst > auditThreshold;
  const projectedAuditRequired = annualizedTurnover > auditThreshold;

  const presumptiveMaxLimit = cashReceiptPct <= 5 ? 30000000 : 20000000;
  const presumptiveEligible = totalSalesExGst <= presumptiveMaxLimit;
  const digitalProfit6Pct = round2(digitalReceipts * 0.06);
  const cashProfit8Pct = round2(cashReceipts * 0.08);
  const unsettledCodProfit8Pct = round2(unsettledCod * 0.08);
  const minPresumptiveProfit = round2(digitalProfit6Pct + cashProfit8Pct);

  // Simplified Trading Account / Estimated Gross Profit (excluding Opening Stock & Direct Expenses)
  const estimatedCogsWithoutOpening = round2(inTaxable - closingStockAtCost);
  const estimatedGrossProfit = round2(totalSalesExGst + closingStockAtCost - inTaxable);
  const estimatedGpPercent =
    totalSalesExGst > 0 ? round2((estimatedGrossProfit / totalSalesExGst) * 100) : 0;

  const creditors = [...creditorMap.values()]
    .sort((a, b) => b.balanceDue - a.balanceDue)
    .map((c) => ({
      ...c,
      totalBilled: round2(c.totalBilled),
      totalPaid: round2(c.totalPaid),
      balanceDue: round2(c.balanceDue),
    }));
  const totalCreditors = round2(creditors.reduce((s, c) => s + c.balanceDue, 0));
  const totalDebtors = round2(debtors.reduce((s, d) => s + d.amountDue, 0));

  const dueDates = [
    {
      compliance: "GSTR-1 (Outward Supplies)",
      frequency: "Monthly / QRMP",
      dueDate: "11th of next month (QRMP: 13th after quarter)",
      notes: "Mandatory Table 12A/12B HSN & Table 13 Document summary.",
    },
    {
      compliance: "GSTR-3B (Tax Summary & Payment)",
      frequency: "Monthly / QRMP",
      dueDate: "20th of next month (QRMP: 22nd/24th in UP)",
      notes: "Reconcile Table 4(A) ITC against GSTR-2B before claiming.",
    },
    {
      compliance: "GSTR-9 / 9C (Annual Return)",
      frequency: "Annual",
      dueDate: `31 Dec ${fyInfo.fyEnd}`,
      notes: "Optional ≤ ₹2 Cr (GSTR-9) · Reconciliation GSTR-9C if > ₹5 Cr.",
    },
    {
      compliance: `ITR — Non-Audit (${fyInfo.ayLabel})`,
      frequency: "Annual",
      dueDate: `31 Jul ${fyInfo.ayStart}`,
      notes: "Applies if opting for Sec 44AD or turnover below 44AB limit.",
    },
    {
      compliance: `Tax Audit Form 3CB/3CD (${fyInfo.ayLabel})`,
      frequency: "Annual",
      dueDate: `30 Sep ${fyInfo.ayStart}`,
      notes: "Mandatory if turnover > ₹1 Cr (or > ₹10 Cr with ≤5% cash).",
    },
    {
      compliance: `ITR — Tax Audit (${fyInfo.ayLabel})`,
      frequency: "Annual",
      dueDate: `31 Oct ${fyInfo.ayStart}`,
      notes: "For taxpayers subject to Tax Audit u/s 44AB.",
    },
    {
      compliance: "Advance Tax Installments",
      frequency: "Quarterly",
      dueDate: `15 Jun / 15 Sep / 15 Dec / 15 Mar`,
      notes: "44AD optees pay 100% in single installment by 15 Mar.",
    },
    {
      compliance: "Schedule H1 / Rule 65 Registers",
      frequency: "Continuous",
      dueDate: "Retain minimum 2–3 years",
      notes: "Drug Inspector verification + Rx preservation.",
    },
  ];

  const storeGstin = String(settings.gstin || "").trim().toUpperCase();
  const storePan = String(settings.pan || "").trim().toUpperCase();

  return {
    meta: {
      storeName: settings.storeName || "Muniya Medical Store",
      legalName: settings.legalName || "",
      proprietor: settings.licenceHolderName || "Neeraj Gupta",
      address: [settings.address, settings.cityStatePin].filter(Boolean).join(", "),
      phone: settings.phone || "",
      email: settings.email || "",
      gstin: storeGstin,
      gstinValid: isValidGstin(storeGstin),
      pan: storePan,
      panValid: isValidPan(storePan),
      drugLicense20: settings.drugLicense20 || "",
      drugLicense21: settings.drugLicense21 || "",
      fssaiNo: settings.fssaiNo || "",
      stateCode: stateCodeFromGstin(storeGstin),
      from: from || "",
      to: to || "",
      spanDays,
      filingPeriod: filingPeriodFromDate(from || to),
      fyLabel: fyInfo.fyLabel,
      ayLabel: fyInfo.ayLabel,
      generatedAt: new Date().toISOString(),
    },
    outputGst: {
      invoiceCount: activeOrders.length,
      cancelledCount: cancelledOrders.length,
      editedCount: editedOrders.length,
      taxableValue: round2(outTaxable),
      exemptValue: round2(outExempt),
      totalExGst: totalSalesExGst,
      cgst: round2(outCgst),
      sgst: round2(outSgst),
      igst: 0,
      totalTax: round2(outTotalTax),
      deliveryCharges: round2(outDelivery),
      discount: round2(outDiscount),
      grossSales: round2(outGross),
    },
    inputItc: {
      billCount: purchaseRegister.length,
      taxableValue: round2(inTaxable),
      exemptValue: round2(inExempt),
      cgst: round2(inCgst),
      sgst: round2(inSgst),
      igst: 0,
      totalItc: round2(inTotalTax),
      verifiedItc: round2(verifiedItcCgst + verifiedItcSgst),
      verifiedItcCgst: round2(verifiedItcCgst),
      verifiedItcSgst: round2(verifiedItcSgst),
      unverifiedItc: round2(unverifiedItcCgst + unverifiedItcSgst),
      unverifiedItcCgst: round2(unverifiedItcCgst),
      unverifiedItcSgst: round2(unverifiedItcSgst),
      missingSupplierGstinBills,
      discount: round2(inDiscount),
      grossPurchases: round2(inGross),
    },
    gstr3b: {
      // Backwards-compatible fields
      outwardTaxable31a: round2(outTaxable),
      outwardCgst: round2(outCgst),
      outwardSgst: round2(outSgst),
      eligibleItcCgst4A: round2(inCgst),
      eligibleItcSgst4A: round2(inSgst),
      netCgstPayable: netCgst,
      netSgstPayable: netSgst,
      netGstPayable,
      status: netGstPayable >= 0 ? "PAYABLE" : "ITC_CREDIT_CARRY_FORWARD",
      // Full GSTR-3B tables
      table31a: {
        label: "3.1(a) Outward taxable supplies (other than zero, nil & exempt)",
        taxable: round2(outTaxable),
        igst: 0,
        cgst: round2(outCgst),
        sgst: round2(outSgst),
        cess: 0,
      },
      table31b: {
        label: "3.1(b) Outward taxable supplies (zero rated)",
        taxable: 0,
        igst: 0,
        cgst: 0,
        sgst: 0,
        cess: 0,
      },
      table31c: {
        label: "3.1(c) Other outward supplies (Nil rated, exempted — 0% GST drugs)",
        taxable: round2(outExempt),
        igst: 0,
        cgst: 0,
        sgst: 0,
        cess: 0,
      },
      table31d: {
        label: "3.1(d) Inward supplies liable to Reverse Charge (RCM)",
        taxable: 0,
        igst: 0,
        cgst: 0,
        sgst: 0,
        cess: 0,
      },
      table31e: {
        label: "3.1(e) Non-GST outward supplies",
        taxable: 0,
        igst: 0,
        cgst: 0,
        sgst: 0,
        cess: 0,
      },
      table32: {
        label: "3.2 Inter-state supplies to unregistered persons",
        taxable: 0,
        igst: 0,
      },
      table4A: {
        label: "4(A)(5) All other ITC (Verify with GSTR-2B)",
        igst: 0,
        cgst: round2(inCgst),
        sgst: round2(inSgst),
        cess: 0,
        verifiedCgst: round2(verifiedItcCgst),
        verifiedSgst: round2(verifiedItcSgst),
        atRiskTotal: round2(unverifiedItcCgst + unverifiedItcSgst),
      },
      table4B: {
        label: "4(B) ITC Reversed (Rule 38/42/43 / Others — confirm with CA)",
        igst: 0,
        cgst: 0,
        sgst: 0,
        cess: 0,
      },
      table4D: {
        label: "4(D) Ineligible ITC (Section 17(5) — confirm with CA)",
        igst: 0,
        cgst: 0,
        sgst: 0,
        cess: 0,
      },
      table5: {
        label: "5 Exempt, nil-rated and non-GST inward supplies",
        interState: 0,
        intraState: round2(inExempt),
      },
      table61: {
        label: "6.1 Net Tax Payable / (ITC Credit Carry-Forward)",
        igst: 0,
        cgst: netCgst,
        sgst: netSgst,
        total: netGstPayable,
      },
    },
    channels: {
      pos: { count: channelTotals.POS.count, total: round2(channelTotals.POS.total) },
      online: { count: channelTotals.ONLINE.count, total: round2(channelTotals.ONLINE.total) },
    },
    payments: Object.fromEntries(
      Object.entries(paymentTotals).map(([k, v]) => [k, round2(v)])
    ),
    b2csSummary,
    purchaseRateSummary,
    hsnSummary: hsnB2cSummary,
    hsnB2bSummary,
    hsnB2cSummary,
    salesRegister,
    purchaseRegister,
    docSummary,
    reconciliation: {
      b2csTaxableSum,
      hsnTaxableSum,
      taxableDiff,
      b2csTaxSum,
      hsnTaxSum,
      taxDiff,
      hsnMatchesB2cs: taxableDiff <= 1 && taxDiff <= 1,
      shortHsnCount,
      under6HsnCount,
      missingSupplierGstinBills,
      editedBillsCount: editedOrders.length,
    },
    incomeTax: {
      fyLabel: fyInfo.fyLabel,
      ayLabel: fyInfo.ayLabel,
      section44AB: {
        periodTurnoverExGst: totalSalesExGst,
        periodGrossSales: round2(outGross),
        annualizedTurnover,
        spanDays,
        cashReceipts: round2(cashReceipts),
        digitalReceipts: round2(digitalReceipts),
        unsettledCod: round2(unsettledCod),
        cashReceiptPct,
        cashPayments: round2(cashPayments),
        totalPurchasePayments: round2(totalPurchasePayments),
        cashPaymentPct,
        qualifiesFor10Cr,
        auditThreshold,
        auditRequired,
        projectedAuditRequired,
        status: auditRequired
          ? "AUDIT_REQUIRED"
          : projectedAuditRequired
            ? "PROJECTED_AUDIT"
            : "NO_AUDIT",
      },
      section44AD: {
        maxLimit: presumptiveMaxLimit,
        eligible: presumptiveEligible,
        digitalProfit6Pct,
        cashProfit8Pct,
        unsettledCodProfit8Pct,
        minPresumptiveProfit,
        effectiveMarginPct:
          totalReceipts > 0 ? round2((minPresumptiveProfit / totalReceipts) * 100) : 0,
        note: "Eligible for retail pharmacies (excl. doctors under 44AD(6)). Opting out triggers 5-year lock-in u/s 44AD(4).",
      },
      section40A3: {
        limitPerPartyPerDay: 10000,
        count: section40a3Alerts.length,
        totalRisk: round2(section40a3Alerts.reduce((s, a) => s + a.disallowedRisk, 0)),
        alerts: section40a3Alerts,
      },
      section269ST: {
        limit: 200000,
        count: section269stAlerts.length,
        totalPenaltyRisk: round2(section269stAlerts.reduce((s, a) => s + a.penaltyRisk, 0)),
        alerts: section269stAlerts,
      },
      tradingAccount: {
        salesExGst: totalSalesExGst,
        purchasesExGst: round2(inTaxable),
        openingStockPlaceholder: 0,
        closingStockAtCost: round2(closingStockAtCost),
        closingStockAtMrp: round2(closingStockAtMrp),
        estimatedCogsWithoutOpening,
        estimatedGrossProfit,
        estimatedGpPercent,
        skuCount: stockValuation.length,
        costActualCount,
        costFallbackCount,
        note: "Opening stock is set to ₹0 — CA should add prior-year Closing Stock & direct expenses (freight/rent/electricity/salaries) to compute final Net Profit.",
      },
      stockValuation,
      creditors,
      totalCreditors,
      debtors,
      totalDebtors,
      dueDates,
    },
  };
}

// Official GST Portal GSTR-1 Offline Tool compatible JSON structure (Phase-3 Table 12 & 13)
export function buildGstr1Json(report) {
  const pos = report.meta.stateCode || "09";
  const b2csTaxable = report.b2csSummary.filter((r) => r.rate > 0);
  const nilExempt = report.b2csSummary.find((r) => r.rate === 0);

  const payload = {
    gstin: report.meta.gstin || "",
    fp: report.meta.filingPeriod,
    version: "GST3.1.0",
    hash: "hash",
    b2cs: b2csTaxable.map((r) => ({
      sply_ty: "INTRA",
      rt: r.rate,
      typ: "OE",
      pos,
      txval: r.taxableValue,
      camt: r.cgst,
      samt: r.sgst,
      csamt: 0,
    })),
    hsn: {
      // Phase-3 bifurcation: Table 12A (B2B) and Table 12B (B2C)
      hsn_b2b: (report.hsnB2bSummary || []).map((h, idx) => ({
        num: idx + 1,
        hsn_sc: h.hsn,
        desc: String(h.description || "").slice(0, 30),
        uqc: h.uqc || "OTH-OTHERS",
        qty: h.qty,
        txval: h.taxableValue,
        iamt: 0,
        camt: h.cgst,
        samt: h.sgst,
        csamt: 0,
        rt: h.rate,
      })),
      hsn_b2c: (report.hsnB2cSummary || report.hsnSummary || []).map((h, idx) => ({
        num: idx + 1,
        hsn_sc: h.hsn,
        desc: String(h.description || "").slice(0, 30),
        uqc: h.uqc || "OTH-OTHERS",
        qty: h.qty,
        txval: h.taxableValue,
        iamt: 0,
        camt: h.cgst,
        samt: h.sgst,
        csamt: 0,
        rt: h.rate,
      })),
    },
    doc_issue: {
      doc_det: [
        {
          doc_num: 1,
          doc_typ: report.docSummary.nature,
          docs: [
            {
              num: 1,
              from: report.docSummary.fromSerial,
              to: report.docSummary.toSerial,
              totnum: report.docSummary.totalNumber,
              cancel: report.docSummary.cancelled,
              net_issue: report.docSummary.netIssued,
            },
          ],
        },
      ],
    },
  };

  if (nilExempt && nilExempt.taxableValue > 0) {
    payload.nil = {
      inv: [
        {
          sply_ty: "INTRB2C",
          nil_amt: 0,
          expt_amt: nilExempt.taxableValue,
          ngsup_amt: 0,
        },
      ],
    };
  }

  return payload;
}

// Structured GSTR-3B JSON mirroring GST Portal schema
export function buildGstr3bJson(report) {
  const g = report.gstr3b;
  return {
    gstin: report.meta.gstin || "",
    ret_period: report.meta.filingPeriod,
    sup_details: {
      osup_det: {
        txval: g.table31a.taxable,
        iamt: g.table31a.igst,
        camt: g.table31a.cgst,
        samt: g.table31a.sgst,
        csamt: g.table31a.cess,
      },
      osup_zero: {
        txval: g.table31b.taxable,
        iamt: 0,
        camt: 0,
        samt: 0,
        csamt: 0,
      },
      osup_nil_exmp: {
        txval: g.table31c.taxable,
      },
      isup_rev: {
        txval: g.table31d.taxable,
        iamt: 0,
        camt: 0,
        samt: 0,
        csamt: 0,
      },
      osup_nongst: {
        txval: g.table31e.taxable,
      },
    },
    inter_sup: {
      unreg_details: [],
      comp_details: [],
      uin_details: [],
    },
    itc_elg: {
      itc_avl: [
        {
          ty: "OTH",
          iamt: g.table4A.igst,
          camt: g.table4A.cgst,
          samt: g.table4A.sgst,
          csamt: 0,
        },
      ],
      itc_rev: [
        { ty: "RUL", iamt: 0, camt: 0, samt: 0, csamt: 0 },
        { ty: "OTH", iamt: 0, camt: 0, samt: 0, csamt: 0 },
      ],
      itc_net: {
        iamt: g.table4A.igst,
        camt: g.table4A.cgst,
        samt: g.table4A.sgst,
        csamt: 0,
      },
      itc_inelg: [
        { ty: "RUL", iamt: 0, camt: 0, samt: 0, csamt: 0 },
        { ty: "OTH", iamt: 0, camt: 0, samt: 0, csamt: 0 },
      ],
    },
    inward_sup: {
      isup_details: [
        { ty: "GST", inter: 0, intra: g.table5.intraState },
        { ty: "NONGST", inter: 0, intra: 0 },
      ],
    },
    tx_pmt: {
      net_igst_payable: g.table61.igst,
      net_cgst_payable: g.table61.cgst,
      net_sgst_payable: g.table61.sgst,
      total_net_payable: g.table61.total,
      status: g.status,
      note: "Verify Table 4(A) ITC against GSTR-2B before offsetting on GST Portal.",
    },
  };
}

function xmlRow(cells, styleId = "") {
  const sAttr = styleId ? ` ss:StyleID="${styleId}"` : "";
  const body = cells
    .map((c) => {
      if (typeof c === "number" && Number.isFinite(c)) {
        return `<Cell${sAttr}><Data ss:Type="Number">${round2(c)}</Data></Cell>`;
      }
      return `<Cell${sAttr}><Data ss:Type="String">${escXml(safeSheetText(c))}</Data></Cell>`;
    })
    .join("");
  return `<Row>${body}</Row>`;
}

function xmlSheet(name, headers, rows) {
  const safeName = escXml(String(name).slice(0, 31));
  return `<Worksheet ss:Name="${safeName}"><Table>${xmlRow(headers, "hdr")}${rows
    .map((r) => xmlRow(r))
    .join("")}</Table></Worksheet>`;
}

// 11-Sheet CA & Income Tax Excel Workbook (SpreadsheetML XML)
export function buildExcelWorkbookXml(report) {
  const g = report.gstr3b;
  const it = report.incomeTax;

  const summaryRows = [
    ["Store Name", report.meta.storeName, ""],
    ["Legal Name", report.meta.legalName, ""],
    ["Proprietor", report.meta.proprietor, ""],
    ["GSTIN", report.meta.gstin, report.meta.gstinValid ? "Valid Format" : "CHECK / PLACEHOLDER"],
    ["PAN", report.meta.pan, report.meta.panValid ? "Valid Format" : "MISSING / CHECK"],
    ["Drug Licences", `20: ${report.meta.drugLicense20} | 21: ${report.meta.drugLicense21}`, ""],
    ["Financial / Assessment Year", `${report.meta.fyLabel} / ${report.meta.ayLabel}`, ""],
    ["Period From - To", `${report.meta.from || "All"} to ${report.meta.to || "All"}`, `FP: ${report.meta.filingPeriod}`],
    ["", "", ""],
    ["GSTR-3B TABLE 3.1 / 4 / 5 / 6.1", "Taxable / Value (INR)", "CGST + SGST (INR)"],
    [g.table31a.label, g.table31a.taxable, round2(g.table31a.cgst + g.table31a.sgst)],
    [g.table31c.label, g.table31c.taxable, 0],
    [g.table31d.label, g.table31d.taxable, 0],
    [g.table4A.label, report.inputItc.taxableValue, round2(g.table4A.cgst + g.table4A.sgst)],
    ["  ↳ ITC Verified (Valid Supplier GSTIN)", "", report.inputItc.verifiedItc],
    ["  ↳ ITC At Risk (Missing/Invalid GSTIN)", "", report.inputItc.unverifiedItc],
    [g.table4B.label, 0, 0],
    [g.table4D.label, 0, 0],
    [g.table5.label, g.table5.intraState, 0],
    ["6.1 Net CGST Payable / (Credit)", "", g.table61.cgst],
    ["6.1 Net SGST Payable / (Credit)", "", g.table61.sgst],
    ["6.1 Total Net GST Payable / (Credit)", "", g.table61.total],
    ["", "", ""],
    ["CHANNEL & PAYMENT SPLIT", "Count / Note", "Amount (INR)"],
    ["Counter (POS) Sales", `${report.channels.pos.count} bills`, report.channels.pos.total],
    ["Online Sales", `${report.channels.online.count} orders`, report.channels.online.total],
    ["Cash Sales", "", report.payments.Cash || 0],
    ["UPI Sales", "", report.payments.UPI || 0],
    ["Card Sales", "", report.payments.Card || 0],
    ["COD (Pending/Unsettled)", "", report.payments.COD || 0],
    ["", "", ""],
    ["PORTAL RECONCILIATION", "Status", "Detail"],
    ["Table 12 HSN == Table 7 B2CS", report.reconciliation.hsnMatchesB2cs ? "MATCHED" : "MISMATCH", `Diff Taxable: ${report.reconciliation.taxableDiff}, Tax: ${report.reconciliation.taxDiff}`],
    ["Suppliers Missing Valid GSTIN", report.reconciliation.missingSupplierGstinBills > 0 ? "WARNING" : "OK", `${report.reconciliation.missingSupplierGstinBills} bills`],
    ["Edited / Returned Bills", "", `${report.reconciliation.editedBillsCount} bills`],
  ];

  const incomeTaxRows = [
    ["SECTION 44AB — TAX AUDIT TRACKER", "Value", "Guideline"],
    ["Financial / Assessment Year", `${it.fyLabel} / ${it.ayLabel}`, ""],
    ["Period Turnover (ex-GST)", it.section44AB.periodTurnoverExGst, `Span: ${it.section44AB.spanDays} days`],
    ["Projected Annual Turnover", it.section44AB.annualizedTurnover, "Annualized if < 330 days"],
    ["Cash Receipts (INR)", it.section44AB.cashReceipts, `${it.section44AB.cashReceiptPct}% of collected`],
    ["Digital Receipts (UPI/Card/Online)", it.section44AB.digitalReceipts, "Eligible for 6% u/s 44AD"],
    ["Unsettled COD", it.section44AB.unsettledCod, "Pending customer settlement"],
    ["Cash Payments to Suppliers", it.section44AB.cashPayments, `${it.section44AB.cashPaymentPct}% of paid`],
    ["5% Cash Limit Met (Both <= 5%)?", it.section44AB.qualifiesFor10Cr ? "YES — ₹10 Cr Limit" : "NO — ₹1 Cr Limit", "Sec 44AB(a) enhanced limit"],
    ["Applicable Tax Audit Threshold", it.section44AB.auditThreshold, "INR"],
    ["Audit Status", it.section44AB.status, "Form 3CB/3CD due 30 Sep"],
    ["", "", ""],
    ["SECTION 44AD — PRESUMPTIVE TAX", "Amount (INR)", "Note"],
    ["Eligible Turnover Limit", it.section44AD.maxLimit, "₹3 Cr if cash <= 5%, else ₹2 Cr"],
    ["Eligible for 44AD?", it.section44AD.eligible ? "YES" : "NO", it.section44AD.note],
    ["Digital Profit @ 6%", it.section44AD.digitalProfit6Pct, "UPI / Card / Bank receipts"],
    ["Cash Profit @ 8%", it.section44AD.cashProfit8Pct, "Cash receipts"],
    ["Minimum Presumptive Profit", it.section44AD.minPresumptiveProfit, `Eff. Margin: ${it.section44AD.effectiveMarginPct}%`],
    ["", "", ""],
    ["DUE DATES CHECKLIST", "Due Date", "Notes"],
    ...it.dueDates.map((d) => [d.compliance, d.dueDate, d.notes]),
  ];

  const alertRows = [
    ...it.section40A3.alerts.map((a) => [
      "Sec 40A(3)",
      a.date,
      a.party,
      a.gstin || "",
      a.refs,
      a.amount,
      a.disallowedRisk,
      "100% Expense Disallowance Risk",
    ]),
    ...it.section269ST.alerts.map((a) => [
      "Sec 269ST",
      a.date,
      a.party,
      a.phone || "",
      a.refs,
      a.amount,
      a.penaltyRisk,
      "100% Penalty Risk u/s 271DA",
    ]),
  ];
  if (!alertRows.length) {
    alertRows.push(["NONE", "", "No 40A(3) or 269ST cash violations detected in this period", "", "", 0, 0, "Compliant"]);
  }

  const creditorsDebtorsRows = [
    ...it.creditors.map((c) => [
      "SUNDRY CREDITOR (Payable)",
      c.supplierName,
      c.supplierGstin,
      `${c.billsCount} bill(s)`,
      c.oldestBillDate,
      c.totalBilled,
      c.totalPaid,
      c.balanceDue,
    ]),
    ...it.debtors.map((d) => [
      "SUNDRY DEBTOR (Receivable)",
      d.customerName,
      d.phone,
      d.invoiceNo,
      d.date,
      d.amountDue,
      0,
      d.amountDue,
    ]),
  ];
  if (!creditorsDebtorsRows.length) {
    creditorsDebtorsRows.push(["NONE", "No unpaid supplier bills or pending COD orders", "", "", "", 0, 0, 0]);
  }

  const tradingRows = [
    ["Sales (ex-GST Taxable + Exempt)", it.tradingAccount.salesExGst],
    ["Opening Stock (Enter from Prior Year B/S)", it.tradingAccount.openingStockPlaceholder],
    ["Purchases (ex-GST)", it.tradingAccount.purchasesExGst],
    ["Closing Stock at Cost (ICDS II incl. Loose Units)", it.tradingAccount.closingStockAtCost],
    ["Closing Stock at MRP (Memo Reference)", it.tradingAccount.closingStockAtMrp],
    ["Est. Gross Profit (before Opening Stock & Direct Exp.)", it.tradingAccount.estimatedGrossProfit],
    ["Est. Gross Profit %", it.tradingAccount.estimatedGpPercent],
    ["SKUs Valued with Actual Cost/PTR", it.tradingAccount.costActualCount],
    ["SKUs Valued with Est. 78% MRP Fallback", it.tradingAccount.costFallbackCount],
  ];

  const sheets = [
    xmlSheet("GSTR3B_Summary", ["Field", "Value / Taxable", "Tax / Status"], summaryRows),
    xmlSheet(
      "GSTR1_B2CS",
      ["GST Rate (%)", "Supply Type", "Place of Supply", "Taxable Value", "CGST", "SGST", "IGST", "Total Tax", "Gross Value"],
      report.b2csSummary.map((r) => [
        r.rate,
        "INTRA",
        report.meta.stateCode,
        r.taxableValue,
        r.cgst,
        r.sgst,
        0,
        r.totalTax,
        r.grossValue,
      ])
    ),
    xmlSheet(
      "GSTR1_HSN_T12",
      ["Table Segment", "HSN Code", "Description", "UQC", "Total Qty", "GST Rate (%)", "Taxable Value", "CGST", "SGST", "IGST", "Total Value", "Warning"],
      report.hsnB2cSummary.map((h) => [
        h.segment,
        h.hsn,
        h.description,
        h.uqc,
        h.qty,
        h.rate,
        h.taxableValue,
        h.cgst,
        h.sgst,
        0,
        h.totalValue,
        h.digitWarning,
      ])
    ),
    xmlSheet(
      "GSTR1_Docs_T13",
      ["Nature of Document", "Sr. No. From", "Sr. No. To", "Total Number", "Cancelled", "Net Issued", "Edited / Returned"],
      [[
        report.docSummary.nature,
        report.docSummary.fromSerial,
        report.docSummary.toSerial,
        report.docSummary.totalNumber,
        report.docSummary.cancelled,
        report.docSummary.netIssued,
        report.docSummary.editedOrReturned,
      ]]
    ),
    xmlSheet(
      "Sales_Register",
      ["Invoice No", "Date", "Channel", "Customer", "Phone", "Payment Mode", "Payment Status", "UTR / Ref", "Units", "Taxable", "Exempt (0%)", "CGST", "SGST", "Total GST", "Discount", "Delivery Fee", "Invoice Total", "Edited?"],
      report.salesRegister.map((s) => [
        s.invoiceNo,
        s.date,
        s.channel,
        s.customerName,
        s.phone,
        s.paymentMethod,
        s.paymentStatus,
        s.paymentRef,
        s.itemsCount,
        s.taxableValue,
        s.exemptValue,
        s.cgst,
        s.sgst,
        s.totalGst,
        s.discount,
        s.deliveryFee,
        s.invoiceTotal,
        s.edited ? "YES" : "NO",
      ])
    ),
    xmlSheet(
      "Purchase_ITC_GSTR2B",
      ["Bill No", "Bill Date", "Supplier", "Supplier GSTIN", "GSTIN Valid?", "Supplier DL", "Units (incl Free)", "Taxable Value", "CGST", "SGST", "Total GST (ITC)", "Discount", "Bill Total", "Paid", "Balance Due", "Payment Status", "Payment Mode"],
      report.purchaseRegister.map((p) => [
        p.billNo,
        p.billDate,
        p.supplierName,
        p.supplierGstin,
        p.gstinValid ? "YES" : "MISSING/CHECK",
        p.supplierDl,
        p.itemsCount,
        p.taxableValue,
        p.cgst,
        p.sgst,
        p.totalGst,
        p.discount,
        p.billTotal,
        p.paidAmount,
        p.balanceDue,
        p.paymentStatus,
        p.paymentMethod,
      ])
    ),
    xmlSheet("IncomeTax_44AB_44AD", ["Particulars", "Amount / Status", "Notes"], incomeTaxRows),
    xmlSheet(
      "Cash_Alerts_40A3_269ST",
      ["Section", "Date", "Party", "GSTIN / Phone", "Bill / Invoice Refs", "Cash Amount", "Tax / Penalty Risk", "Remark"],
      alertRows
    ),
    xmlSheet(
      "Closing_Stock_Valuation",
      ["Medicine", "HSN", "Batch", "Expiry", "Packs", "Loose Units", "Units/Pack", "Total Equiv Packs", "Cost/Pack", "MRP/Pack", "Cost Basis", "GST %", "Value at Cost", "Value at MRP"],
      it.stockValuation.map((s) => [
        s.name,
        s.hsn,
        s.batchNo,
        s.expiryDate,
        s.packs,
        s.looseUnits,
        s.unitsPerPack,
        s.totalPacksEquiv,
        s.costPerPack,
        s.mrpPerPack,
        s.costBasis,
        s.gstRate,
        s.stockValueCost,
        s.stockValueMrp,
      ])
    ),
    xmlSheet(
      "Creditors_Debtors",
      ["Type", "Party", "GSTIN / Phone", "Ref / Bills", "Date", "Billed", "Paid", "Balance Due"],
      creditorsDebtorsRows
    ),
    xmlSheet("Trading_Account_PL", ["Line Item", "Amount (INR) / Count"], tradingRows),
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal"><Font ss:Size="10"/></Style>
  <Style ss:ID="hdr"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#044738" ss:Pattern="Solid"/></Style>
 </Styles>
 ${sheets.join("\n ")}
</Workbook>`;
}

export function buildGstCsv(report, kind) {
  let headers = [];
  let rows = [];
  if (kind === "sales") {
    headers = ["Invoice No", "Date", "Channel", "Customer", "Phone", "Payment Mode", "Payment Status", "UTR/Ref", "Units", "Taxable", "Exempt (0%)", "CGST", "SGST", "Total GST", "Discount", "Delivery", "Invoice Total", "Edited"];
    rows = report.salesRegister.map((s) => [s.invoiceNo, s.date, s.channel, s.customerName, s.phone, s.paymentMethod, s.paymentStatus, s.paymentRef, s.itemsCount, s.taxableValue, s.exemptValue, s.cgst, s.sgst, s.totalGst, s.discount, s.deliveryFee, s.invoiceTotal, s.edited ? "YES" : "NO"]);
  } else if (kind === "purchases") {
    headers = ["Bill No", "Bill Date", "Supplier", "Supplier GSTIN", "GSTIN Valid", "Supplier DL", "Units (incl Free)", "Taxable Value", "CGST", "SGST", "Total GST (ITC)", "Discount", "Bill Total", "Paid", "Balance Due", "Payment Status", "Payment Mode"];
    rows = report.purchaseRegister.map((p) => [p.billNo, p.billDate, p.supplierName, p.supplierGstin, p.gstinValid ? "YES" : "NO", p.supplierDl, p.itemsCount, p.taxableValue, p.cgst, p.sgst, p.totalGst, p.discount, p.billTotal, p.paidAmount, p.balanceDue, p.paymentStatus, p.paymentMethod]);
  } else if (kind === "hsn") {
    headers = ["Segment", "HSN Code", "Description", "UQC", "Total Qty", "GST Rate (%)", "Taxable Value", "CGST", "SGST", "IGST", "Total Value", "Warning"];
    rows = report.hsnB2cSummary.map((h) => [h.segment, h.hsn, h.description, h.uqc, h.qty, h.rate, h.taxableValue, h.cgst, h.sgst, 0, h.totalValue, h.digitWarning]);
  } else if (kind === "gstr3b") {
    const g = report.gstr3b;
    headers = ["Table", "Description", "Taxable / Value", "IGST", "CGST", "SGST", "Cess"];
    rows = [
      ["3.1(a)", g.table31a.label, g.table31a.taxable, 0, g.table31a.cgst, g.table31a.sgst, 0],
      ["3.1(b)", g.table31b.label, 0, 0, 0, 0, 0],
      ["3.1(c)", g.table31c.label, g.table31c.taxable, 0, 0, 0, 0],
      ["3.1(d)", g.table31d.label, 0, 0, 0, 0, 0],
      ["3.1(e)", g.table31e.label, 0, 0, 0, 0, 0],
      ["4(A)(5)", g.table4A.label, report.inputItc.taxableValue, 0, g.table4A.cgst, g.table4A.sgst, 0],
      ["4(B)", g.table4B.label, 0, 0, 0, 0, 0],
      ["4(D)", g.table4D.label, 0, 0, 0, 0, 0],
      ["5", g.table5.label, g.table5.intraState, 0, 0, 0, 0],
      ["6.1", g.table61.label, "", 0, g.table61.cgst, g.table61.sgst, 0],
    ];
  } else if (kind === "stock") {
    headers = ["Medicine", "HSN", "Batch", "Expiry", "Packs", "Loose Units", "Units/Pack", "Equiv Packs", "Cost/Pack", "MRP/Pack", "Cost Basis", "GST %", "Value at Cost", "Value at MRP"];
    rows = report.incomeTax.stockValuation.map((s) => [s.name, s.hsn, s.batchNo, s.expiryDate, s.packs, s.looseUnits, s.unitsPerPack, s.totalPacksEquiv, s.costPerPack, s.mrpPerPack, s.costBasis, s.gstRate, s.stockValueCost, s.stockValueMrp]);
  } else if (kind === "alerts") {
    headers = ["Section", "Date", "Party", "GSTIN / Phone", "Refs", "Cash Amount", "Risk Amount"];
    rows = [
      ...report.incomeTax.section40A3.alerts.map((a) => ["Sec 40A(3)", a.date, a.party, a.gstin || "", a.refs, a.amount, a.disallowedRisk]),
      ...report.incomeTax.section269ST.alerts.map((a) => ["Sec 269ST", a.date, a.party, a.phone || "", a.refs, a.amount, a.penaltyRisk]),
    ];
  } else if (kind === "creditors") {
    headers = ["Supplier", "GSTIN", "Bills", "Oldest Bill", "Total Billed", "Total Paid", "Balance Due"];
    rows = report.incomeTax.creditors.map((c) => [c.supplierName, c.supplierGstin, c.billsCount, c.oldestBillDate, c.totalBilled, c.totalPaid, c.balanceDue]);
  } else if (kind === "debtors") {
    headers = ["Invoice No", "Date", "Customer", "Phone", "Channel", "Payment Mode", "Status", "Amount Due"];
    rows = report.incomeTax.debtors.map((d) => [d.invoiceNo, d.date, d.customerName, d.phone, d.channel, d.paymentMethod, d.status, d.amountDue]);
  } else {
    headers = ["GST Rate (%)", "Supply Type", "Place of Supply", "Taxable Value", "CGST", "SGST", "IGST", "Total Tax", "Gross Value"];
    rows = report.b2csSummary.map((r) => [r.rate, "INTRA", report.meta.stateCode, r.taxableValue, r.cgst, r.sgst, 0, r.totalTax, r.grossValue]);
  }
  return [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}
