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

export function computeGstReport({
  orders = [],
  purchases = [],
  agents = [],
  settings = {},
  from,
  to,
}) {
  const fromDate = from ? new Date(`${from}T00:00:00+05:30`) : null;
  const toDate = to ? new Date(`${to}T23:59:59.999+05:30`) : null;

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

  // Filter purchase bills in range (billDate is YYYY-MM-DD)
  const purchasesInRange = purchases.filter((b) => {
    const d = String(b.billDate || "");
    if (!d) return false;
    if (from && d < from) return false;
    if (to && d > to) return false;
    return true;
  });

  const rateMap = new Map(); // rate -> { rate, taxable, cgst, sgst, igst, totalTax, gross }
  const hsnMap = new Map(); // hsn|rate -> { hsn, desc, qty, taxable, rate, cgst, sgst, igst, total }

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
    const code = String(hsn || "3004").trim() || "3004";
    const r = Number(rate || 0);
    const key = `${code}|${r}`;
    const cur = hsnMap.get(key) || {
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
    hsnMap.set(key, cur);
  };

  const salesRegister = [];
  let outTaxable = 0;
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
    let invTax = 0;
    let invGross = 0;

    for (const it of items) {
      const rate = Number(it.gstRate ?? 12);
      const lineGross = Number(it.price || 0) * Number(it.qty || 0) * discRatio;
      const lineTaxable = rate > 0 ? lineGross / (1 + rate / 100) : lineGross;
      const lineTax = lineGross - lineTaxable;

      invTaxable += lineTaxable;
      invTax += lineTax;
      invGross += lineGross;

      addRate(rate, lineTaxable, lineTax, lineGross);
      addHsn(it.hsn || "3004", it.name, it.qty, lineTaxable, rate, lineTax, lineGross);
    }

    const total = Number(o.total ?? invGross + deliveryFee);
    outTaxable += invTaxable;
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
    paymentTotals[pm] = (paymentTotals[pm] || 0) + total;

    salesRegister.push({
      invoiceNo: o.invoiceNo || String(o._id).slice(-8),
      date: new Date(o.createdAt).toISOString().slice(0, 10),
      channel: ch === "POS" ? "Counter (POS)" : "Online",
      customerName: o.name || "Walk-in Customer",
      phone: o.phone || "",
      status: o.status,
      paymentMethod: pm,
      paymentStatus: o.paymentStatus || (ch === "POS" ? "Paid" : "Pending"),
      paymentRef: o.paymentRef || "",
      itemsCount: items.reduce((s, i) => s + Number(i.qty || 0), 0),
      taxableValue: round2(invTaxable),
      cgst: round2(invTax / 2),
      sgst: round2(invTax / 2),
      igst: 0,
      totalGst: round2(invTax),
      discount: round2(discount),
      deliveryFee: round2(deliveryFee),
      invoiceTotal: round2(total),
    });
  }

  // Purchase / Input Tax Credit (ITC) Register
  const purchaseRegister = [];
  let inTaxable = 0;
  let inCgst = 0;
  let inSgst = 0;
  let inTotalTax = 0;
  let inGross = 0;
  let inDiscount = 0;

  const sortedPurchases = [...purchasesInRange].sort((a, b) =>
    String(a.billDate || "").localeCompare(String(b.billDate || ""))
  );

  for (const b of sortedPurchases) {
    const ag = b.agentId ? agentMap.get(String(b.agentId)) : null;
    const subtotal = Number(b.subtotal || 0);
    const gstAmount = Number(b.gstAmount || 0);
    const discount = Number(b.discount || 0);
    const total = Number(b.total || subtotal + gstAmount - discount);

    inTaxable += subtotal;
    inCgst += gstAmount / 2;
    inSgst += gstAmount / 2;
    inTotalTax += gstAmount;
    inGross += total;
    inDiscount += discount;

    purchaseRegister.push({
      billNo: b.billNo,
      billDate: b.billDate,
      supplierName: b.agentName || ag?.name || "Direct Supplier",
      supplierGstin: ag?.gstin || "",
      supplierDl: ag?.drugLicenseNo || "",
      itemsCount: (b.items || []).reduce((s, i) => s + Number(i.qty || 0) + Number(i.freeQty || 0), 0),
      taxableValue: round2(subtotal),
      cgst: round2(gstAmount / 2),
      sgst: round2(gstAmount / 2),
      igst: 0,
      totalGst: round2(gstAmount),
      discount: round2(discount),
      billTotal: round2(total),
      paidAmount: round2(b.paidAmount || 0),
      paymentStatus: b.paymentStatus || "Pending",
      paymentMethod: b.paymentMethod || "Credit",
    });
  }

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

  const hsnSummary = [...hsnMap.values()]
    .sort((a, b) => a.hsn.localeCompare(b.hsn) || a.rate - b.rate)
    .map((h) => ({
      hsn: h.hsn,
      description: h.desc,
      uqc: "OTH-OTHERS",
      qty: h.qty,
      rate: h.rate,
      taxableValue: round2(h.taxable),
      cgst: round2(h.cgst),
      sgst: round2(h.sgst),
      igst: 0,
      totalValue: round2(h.total),
    }));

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
  };

  const netCgst = round2(outCgst - inCgst);
  const netSgst = round2(outSgst - inSgst);
  const netGstPayable = round2(outTotalTax - inTotalTax);

  return {
    meta: {
      storeName: settings.storeName || "Muniya Medical Store",
      legalName: settings.legalName || "",
      gstin: String(settings.gstin || "").trim().toUpperCase(),
      stateCode: stateCodeFromGstin(settings.gstin),
      from: from || "",
      to: to || "",
      filingPeriod: filingPeriodFromDate(from || to),
      generatedAt: new Date().toISOString(),
    },
    outputGst: {
      invoiceCount: activeOrders.length,
      cancelledCount: cancelledOrders.length,
      taxableValue: round2(outTaxable),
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
      cgst: round2(inCgst),
      sgst: round2(inSgst),
      igst: 0,
      totalItc: round2(inTotalTax),
      discount: round2(inDiscount),
      grossPurchases: round2(inGross),
    },
    gstr3b: {
      outwardTaxable31a: round2(outTaxable),
      outwardCgst: round2(outCgst),
      outwardSgst: round2(outSgst),
      eligibleItcCgst4A: round2(inCgst),
      eligibleItcSgst4A: round2(inSgst),
      netCgstPayable: netCgst,
      netSgstPayable: netSgst,
      netGstPayable,
      status: netGstPayable >= 0 ? "PAYABLE" : "ITC_CREDIT_CARRY_FORWARD",
    },
    channels: {
      pos: { count: channelTotals.POS.count, total: round2(channelTotals.POS.total) },
      online: { count: channelTotals.ONLINE.count, total: round2(channelTotals.ONLINE.total) },
    },
    payments: Object.fromEntries(
      Object.entries(paymentTotals).map(([k, v]) => [k, round2(v)])
    ),
    b2csSummary,
    hsnSummary,
    salesRegister,
    purchaseRegister,
    docSummary,
  };
}

// Official GST Portal GSTR-1 Offline Tool compatible JSON structure
export function buildGstr1Json(report) {
  const pos = report.meta.stateCode || "09";
  return {
    gstin: report.meta.gstin || "",
    fp: report.meta.filingPeriod,
    version: "GST3.0.4",
    hash: "hash",
    b2cs: report.b2csSummary.map((r) => ({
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
      data: report.hsnSummary.map((h, idx) => ({
        num: idx + 1,
        hsn_sc: h.hsn,
        desc: String(h.description || "").slice(0, 30),
        uqc: h.uqc || "OTH-OTHERS",
        qty: h.qty,
        val: h.totalValue,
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

// Multi-sheet Excel Workbook (SpreadsheetML XML — opens directly in Excel / LibreOffice / Google Sheets)
export function buildExcelWorkbookXml(report) {
  const summaryRows = [
    ["Store Name", report.meta.storeName],
    ["Legal Name", report.meta.legalName],
    ["GSTIN", report.meta.gstin],
    ["Period From", report.meta.from || "All"],
    ["Period To", report.meta.to || "All"],
    ["Filing Period (MMYYYY)", report.meta.filingPeriod],
    ["", ""],
    ["GSTR-3B Section", "Amount (INR)"],
    ["3.1(a) Outward Taxable Value (Sales)", report.gstr3b.outwardTaxable31a],
    ["Output CGST", report.gstr3b.outwardCgst],
    ["Output SGST", report.gstr3b.outwardSgst],
    ["Total Output GST", report.outputGst.totalTax],
    ["Total Gross Sales (incl. Delivery)", report.outputGst.grossSales],
    ["4(A) Eligible ITC — Purchases Taxable", report.inputItc.taxableValue],
    ["Input ITC CGST", report.gstr3b.eligibleItcCgst4A],
    ["Input ITC SGST", report.gstr3b.eligibleItcSgst4A],
    ["Total Input ITC", report.inputItc.totalItc],
    ["Total Gross Purchases", report.inputItc.grossPurchases],
    ["6.1 Net CGST Payable / (Credit)", report.gstr3b.netCgstPayable],
    ["6.1 Net SGST Payable / (Credit)", report.gstr3b.netSgstPayable],
    ["Net GST Payable / (Credit)", report.gstr3b.netGstPayable],
    ["", ""],
    ["Sales Channel Split", "Amount (INR)"],
    [`Counter (POS) Sales (${report.channels.pos.count} bills)`, report.channels.pos.total],
    [`Online Sales (${report.channels.online.count} orders)`, report.channels.online.total],
    ["", ""],
    ["Payment Mode Reconciliation", "Amount (INR)"],
    ["Cash", report.payments.Cash || 0],
    ["UPI", report.payments.UPI || 0],
    ["Card", report.payments.Card || 0],
    ["COD (Pending/Unsettled)", report.payments.COD || 0],
  ];

  const sheets = [
    xmlSheet("GSTR3B_Summary", ["Field", "Value"], summaryRows),
    xmlSheet(
      "B2CS_Rate_Summary",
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
      "HSN_Summary",
      ["HSN Code", "Description", "UQC", "Total Qty", "GST Rate (%)", "Taxable Value", "CGST", "SGST", "IGST", "Total Value"],
      report.hsnSummary.map((h) => [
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
      ])
    ),
    xmlSheet(
      "Sales_Register",
      ["Invoice No", "Date", "Channel", "Customer", "Phone", "Payment Mode", "Payment Status", "UTR / Ref", "Units", "Taxable Value", "CGST", "SGST", "Total GST", "Discount", "Delivery Fee", "Invoice Total"],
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
        s.cgst,
        s.sgst,
        s.totalGst,
        s.discount,
        s.deliveryFee,
        s.invoiceTotal,
      ])
    ),
    xmlSheet(
      "Purchase_ITC_Register",
      ["Bill No", "Bill Date", "Supplier", "Supplier GSTIN", "Supplier DL", "Units (incl Free)", "Taxable Value", "CGST", "SGST", "Total GST (ITC)", "Discount", "Bill Total", "Paid", "Payment Status", "Payment Mode"],
      report.purchaseRegister.map((p) => [
        p.billNo,
        p.billDate,
        p.supplierName,
        p.supplierGstin,
        p.supplierDl,
        p.itemsCount,
        p.taxableValue,
        p.cgst,
        p.sgst,
        p.totalGst,
        p.discount,
        p.billTotal,
        p.paidAmount,
        p.paymentStatus,
        p.paymentMethod,
      ])
    ),
    xmlSheet(
      "Doc_Issue_Summary",
      ["Nature of Document", "Sr. No. From", "Sr. No. To", "Total Number", "Cancelled", "Net Issued"],
      [[
        report.docSummary.nature,
        report.docSummary.fromSerial,
        report.docSummary.toSerial,
        report.docSummary.totalNumber,
        report.docSummary.cancelled,
        report.docSummary.netIssued,
      ]]
    ),
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal"><Font ss:Size="10"/></Style>
  <Style ss:ID="hdr"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#0B5E54" ss:Pattern="Solid"/></Style>
 </Styles>
 ${sheets.join("\n ")}
</Workbook>`;
}

export function buildGstCsv(report, kind) {
  let headers = [];
  let rows = [];
  if (kind === "sales") {
    headers = ["Invoice No", "Date", "Channel", "Customer", "Phone", "Payment Mode", "Payment Status", "UTR/Ref", "Units", "Taxable Value", "CGST", "SGST", "Total GST", "Discount", "Delivery", "Invoice Total"];
    rows = report.salesRegister.map((s) => [s.invoiceNo, s.date, s.channel, s.customerName, s.phone, s.paymentMethod, s.paymentStatus, s.paymentRef, s.itemsCount, s.taxableValue, s.cgst, s.sgst, s.totalGst, s.discount, s.deliveryFee, s.invoiceTotal]);
  } else if (kind === "purchases") {
    headers = ["Bill No", "Bill Date", "Supplier", "Supplier GSTIN", "Supplier DL", "Units (incl Free)", "Taxable Value", "CGST", "SGST", "Total GST (ITC)", "Discount", "Bill Total", "Paid", "Payment Status", "Payment Mode"];
    rows = report.purchaseRegister.map((p) => [p.billNo, p.billDate, p.supplierName, p.supplierGstin, p.supplierDl, p.itemsCount, p.taxableValue, p.cgst, p.sgst, p.totalGst, p.discount, p.billTotal, p.paidAmount, p.paymentStatus, p.paymentMethod]);
  } else if (kind === "hsn") {
    headers = ["HSN Code", "Description", "UQC", "Total Qty", "GST Rate (%)", "Taxable Value", "CGST", "SGST", "IGST", "Total Value"];
    rows = report.hsnSummary.map((h) => [h.hsn, h.description, h.uqc, h.qty, h.rate, h.taxableValue, h.cgst, h.sgst, 0, h.totalValue]);
  } else {
    headers = ["GST Rate (%)", "Supply Type", "Place of Supply", "Taxable Value", "CGST", "SGST", "IGST", "Total Tax", "Gross Value"];
    rows = report.b2csSummary.map((r) => [r.rate, "INTRA", report.meta.stateCode, r.taxableValue, r.cgst, r.sgst, 0, r.totalTax, r.grossValue]);
  }
  return [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}
