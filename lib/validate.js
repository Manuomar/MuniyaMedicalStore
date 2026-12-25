import {
  GST_RATES,
  GRIEVANCE_CATEGORIES,
  POLICY_VERSION,
  SCHEDULE_CODES,
} from "./constants.js";

export const ID_RE = /^[a-f\d]{24}$/i;
export const EMAIL_RE = /^[^\s@,;<>]{1,64}@[^\s@,;<>]{1,180}\.[^\s@,;<>]{2,}$/;
export const PHONE_RE = /^[6-9]\d{9}$/;
export const EXPIRY_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export const isId = (v) => typeof v === "string" && ID_RE.test(v);
export const cleanStr = (v, max = 200) =>
  String(v ?? "")
    .replace(/\u0000/g, "")
    .trim()
    .slice(0, max);

export const cleanUrl = (v, max = 400) => {
  const s = cleanStr(v, max);
  if (!s) return "";
  if (s.startsWith("/")) return s;
  try {
    const u = new URL(s);
    if (u.protocol === "https:" || u.protocol === "http:") return u.toString();
  } catch {
    return "";
  }
  return "";
};

export const isEmail = (v) =>
  typeof v === "string" && v.length <= 160 && EMAIL_RE.test(v.trim().toLowerCase());

export const isPhone = (v) =>
  typeof v === "string" && PHONE_RE.test(v.replace(/\s+/g, "").replace(/^\+91/, ""));

export const normalizePhone = (v) =>
  String(v ?? "")
    .replace(/\D/g, "")
    .slice(-10);

export function parseNumber(v, min = 0, max = 1e7) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return Math.round(n * 100) / 100;
}

export function parseProduct(input) {
  if (!input || typeof input !== "object") return { error: "Invalid product data" };

  const name = cleanStr(input.name, 120);
  if (name.length < 2) return { error: "Product name must be at least 2 characters." };

  const category = cleanStr(input.category || "Medicines", 60) || "Medicines";
  const genericName = cleanStr(input.genericName, 160);
  const manufacturer = cleanStr(input.manufacturer, 120);
  const packSize = cleanStr(input.packSize, 60);
  const countryOfOrigin = cleanStr(input.countryOfOrigin || "India", 60) || "India";
  const batchNo = cleanStr(input.batchNo, 40).toUpperCase();
  const rawHsn = cleanStr(input.hsn, 12).replace(/[^0-9A-Za-z]/g, "").toUpperCase();
  if (rawHsn && rawHsn.length < 4) {
    return { error: "HSN code must be at least 4 characters (e.g. 3004, 9619)." };
  }
  const hsn = rawHsn || "3004";
  const gtin = cleanStr(input.gtin, 32);
  const storageInfo = cleanStr(input.storageInfo, 240);
  const imageUrl = cleanUrl(input.imageUrl, 500);

  let expiryDate = cleanStr(input.expiryDate, 10);
  if (expiryDate && !EXPIRY_RE.test(expiryDate)) {
    return { error: "Expiry format must be YYYY-MM (e.g. 2028-06)." };
  }

  const price = parseNumber(input.price, 0, 500000);
  if (price === null) return { error: "Please enter a valid selling price." };

  const rawMrp =
    input.mrp === "" || input.mrp === undefined || input.mrp === null ? price : input.mrp;
  const mrp = parseNumber(rawMrp, 0, 500000);
  if (mrp === null) return { error: "Please enter a valid MRP." };
  if (price > mrp) {
    return { error: "DPCO Rule: Selling price cannot exceed MRP." };
  }

  const ptr =
    input.ptr === "" || input.ptr === undefined || input.ptr === null
      ? null
      : parseNumber(input.ptr, 0, 500000);
  const ptc =
    input.ptc === "" || input.ptc === undefined || input.ptc === null
      ? price
      : parseNumber(input.ptc, 0, 500000);

  const rawGst = input.gstRate === "" || input.gstRate === undefined || input.gstRate === null ? 12 : Number(input.gstRate);
  if (!Number.isFinite(rawGst) || rawGst < 0 || rawGst > 100) {
    return { error: "GST rate must be between 0% and 100%." };
  }
  const gstRate = Math.round(rawGst * 100) / 100;

  const stockRaw = Number(input.stock);
  if (!Number.isFinite(stockRaw) || stockRaw < 0 || stockRaw > 1000000) {
    return { error: "Please enter a valid stock quantity." };
  }
  const stock = Math.floor(stockRaw);

  const unitsPerPackRaw = parseInt(input.unitsPerPack, 10);
  const unitsPerPack = Number.isFinite(unitsPerPackRaw)
    ? Math.max(1, Math.min(1000, unitsPerPackRaw))
    : 1;
  const unitLabel = cleanStr(input.unitLabel || "Unit", 20) || "Unit";
  const allowLooseSale = Boolean(input.allowLooseSale) && unitsPerPack > 1;
  const looseRaw = parseInt(input.looseUnits, 10);
  const looseUnits =
    allowLooseSale && Number.isFinite(looseRaw) && looseRaw > 0
      ? Math.min(unitsPerPack - 1, looseRaw)
      : 0;

  const lowStockRaw = Number(input.lowStockAt ?? 10);
  const lowStockAt =
    Number.isFinite(lowStockRaw) && lowStockRaw >= 0 && lowStockRaw <= 10000
      ? Math.floor(lowStockRaw)
      : 10;

  const schedule = SCHEDULE_CODES.includes(input.schedule)
    ? input.schedule
    : input.rx
      ? "H"
      : "OTC";

  return {
    data: {
      name,
      genericName,
      category,
      manufacturer,
      packSize,
      countryOfOrigin,
      mrp,
      price,
      ptr,
      ptc,
      gstRate,
      hsn,
      gtin,
      stock,
      lowStockAt,
      unitsPerPack,
      unitLabel,
      allowLooseSale,
      looseUnits,
      batchNo,
      expiryDate,
      schedule,
      rx: schedule !== "OTC",
      storageInfo,
      imageUrl,
      agentId: isId(input.agentId) ? input.agentId : "",
      agentName: cleanStr(input.agentName, 120),
      purchasePrice:
        input.purchasePrice === "" || input.purchasePrice === undefined || input.purchasePrice === null
          ? null
          : parseNumber(input.purchasePrice, 0, 500000),
      active: input.active !== false,
    },
  };
}

export function parseAgent(input) {
  if (!input || typeof input !== "object") return { error: "Invalid agent data." };
  const name = cleanStr(input.name, 100);
  if (name.length < 2) return { error: "Agent name must be at least 2 characters." };
  return {
    data: {
      name,
      company: cleanStr(input.company, 120),
      phone: cleanStr(input.phone, 20),
      email: cleanStr(input.email, 120),
      gstin: cleanStr(input.gstin, 20).toUpperCase(),
      drugLicenseNo: cleanStr(input.drugLicenseNo, 60),
      address: cleanStr(input.address, 260),
      notes: cleanStr(input.notes, 400),
      active: input.active !== false,
    },
  };
}

export function parseSettings(input) {
  if (!input || typeof input !== "object") return { error: "Invalid settings" };

  const storeName = cleanStr(input.storeName, 100);
  if (storeName.length < 2) return { error: "Store name is required." };

  const deliveryFee = parseNumber(input.deliveryFee ?? 0, 0, 2000) ?? 0;
  const freeDeliveryAbove = parseNumber(input.freeDeliveryAbove ?? 0, 0, 50000) ?? 0;
  const minOrderValue = parseNumber(input.minOrderValue ?? 0, 0, 50000) ?? 0;

  const pharmacists = Array.isArray(input.pharmacists)
    ? input.pharmacists
        .slice(0, 12)
        .map((ph) => ({
          name: cleanStr(ph?.name, 100),
          qualification: cleanStr(ph?.qualification, 80),
          regNo: cleanStr(ph?.regNo, 60),
          dutyHours: cleanStr(ph?.dutyHours, 80),
          status: ["On Duty", "Off Duty", "On Leave"].includes(ph?.status)
            ? ph.status
            : "On Duty",
          photoUrl: cleanUrl(ph?.photoUrl, 500),
        }))
        .filter((ph) => ph.name)
    : [];

  return {
    data: {
      storeName,
      legalName: cleanStr(input.legalName, 140),
      tagline: cleanStr(input.tagline, 140),
      phone: cleanStr(input.phone, 30),
      whatsapp: cleanStr(input.whatsapp, 20).replace(/\D/g, ""),
      email: cleanStr(input.email, 120),
      address: cleanStr(input.address, 260),
      cityStatePin: cleanStr(input.cityStatePin, 120),
      timings: cleanStr(input.timings, 120),
      announcement: cleanStr(input.announcement, 200),
      announcementOn: Boolean(input.announcementOn),
      acceptingOrders: input.acceptingOrders !== false,
      deliveryFee,
      freeDeliveryAbove,
      minOrderValue,
      licenceHolderName: cleanStr(input.licenceHolderName, 120),
      licenceHolderAddress: cleanStr(input.licenceHolderAddress, 260),
      drugLicense20: cleanStr(input.drugLicense20, 80),
      drugLicense20Valid: cleanStr(input.drugLicense20Valid, 40),
      drugLicense21: cleanStr(input.drugLicense21, 80),
      drugLicense21Valid: cleanStr(input.drugLicense21Valid, 40),
      drugLicenseWholesale: cleanStr(input.drugLicenseWholesale, 80),
      drugLicenseWholesaleValid: cleanStr(input.drugLicenseWholesaleValid, 40),
      fssaiNo: cleanStr(input.fssaiNo, 40),
      fssaiValid: cleanStr(input.fssaiValid, 40),
      isHospitalPharmacy: Boolean(input.isHospitalPharmacy),
      publicSiteUrl: cleanUrl(input.publicSiteUrl, 200),
      pharmacists,
      gstin: cleanStr(input.gstin, 20).toUpperCase(),
      pan: cleanStr(input.pan, 15).toUpperCase(),
      cin: cleanStr(input.cin, 30).toUpperCase(),
      pvpiHelpline: cleanStr(input.pvpiHelpline || "1800-180-3024", 30),
      grievanceName: cleanStr(input.grievanceName, 100),
      grievanceDesignation: cleanStr(input.grievanceDesignation, 100),
      grievanceEmail: cleanStr(input.grievanceEmail, 120),
      grievancePhone: cleanStr(input.grievancePhone, 30),
      grievanceAddress: cleanStr(input.grievanceAddress, 260),
    },
  };
}

export function parsePurchaseBill(input) {
  if (!input || typeof input !== "object") return { error: "Invalid purchase bill data." };
  const billNo = cleanStr(input.billNo, 60).toUpperCase();
  if (billNo.length < 2) return { error: "Supplier bill number is required." };

  const billDate = cleanStr(input.billDate, 20);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(billDate)) {
    return { error: "Valid bill date (YYYY-MM-DD) is required." };
  }

  const rawItems = Array.isArray(input.items) ? input.items : [];
  if (!rawItems.length) return { error: "Add at least one medicine row to the bill." };
  if (rawItems.length > 60) return { error: "Maximum 60 line items per purchase bill." };

  const items = [];
  for (const row of rawItems) {
    const isNew = Boolean(row?.isNew) || !row?.pid;
    const name = cleanStr(row?.name, 120);
    if (isNew) {
      if (name.length < 2) return { error: "Enter a medicine name for every new item row." };
    } else if (!isId(row?.pid)) {
      return { error: "Select a valid product or switch the row to '+ New'." };
    }

    const qty = Math.floor(Number(row.qty));
    const freeQty = Math.max(0, Math.floor(Number(row.freeQty || 0)));
    const purchaseRate = parseNumber(row.purchaseRate, 0, 500000);
    const mrp = parseNumber(row.mrp ?? 0, 0, 500000) ?? 0;
    const rawSell = row.sellingPrice === "" || row.sellingPrice === undefined ? mrp : row.sellingPrice;
    const sellingPrice = parseNumber(rawSell, 0, 500000) ?? mrp;

    if (!Number.isFinite(qty) || qty < 1 || qty > 100000) {
      return { error: "Each item quantity must be at least 1." };
    }
    if (purchaseRate === null) {
      return { error: "Enter a valid purchase rate for every item." };
    }
    if (mrp > 0 && sellingPrice > mrp) {
      return { error: `DPCO Rule: Selling price cannot exceed MRP for "${name}".` };
    }
    const rawGst = row.gstRate === "" || row.gstRate === undefined || row.gstRate === null ? 12 : Number(row.gstRate);
    if (!Number.isFinite(rawGst) || rawGst < 0 || rawGst > 100) {
      return { error: `Enter a valid GST rate (0–100%) for "${name}".` };
    }
    const gstRate = Math.round(rawGst * 100) / 100;
    const rawHsn = cleanStr(row.hsn, 12).replace(/[^0-9A-Za-z]/g, "").toUpperCase();
    if (rawHsn && rawHsn.length < 4) {
      return { error: `HSN code "${rawHsn}" for "${name}" must be at least 4 characters.` };
    }
    const expiryDate = cleanStr(row.expiryDate, 10);
    if (expiryDate && !EXPIRY_RE.test(expiryDate)) {
      return { error: `Expiry format for "${name}" must be YYYY-MM (e.g. 2028-06).` };
    }
    const schedule = SCHEDULE_CODES.includes(row.schedule) ? row.schedule : "OTC";
    const base = purchaseRate * qty;
    const gst = base * (gstRate / 100);
    const amount = Math.round((base + gst) * 100) / 100;
    items.push({
      isNew,
      pid: isNew ? "" : row.pid,
      name: name || "Medicine",
      genericName: cleanStr(row.genericName, 160),
      manufacturer: cleanStr(row.manufacturer, 120),
      packSize: cleanStr(row.packSize, 60),
      category: cleanStr(row.category || "Medicines", 60) || "Medicines",
      hsn: rawHsn || "3004",
      hsnLabel: cleanStr(row.hsnLabel, 60),
      lowStockAt: Number.isFinite(Number(row.lowStockAt)) ? Math.max(0, Math.floor(Number(row.lowStockAt))) : 10,
      schedule,
      batchNo: cleanStr(row.batchNo, 40).toUpperCase(),
      expiryDate,
      qty,
      freeQty,
      purchaseRate,
      mrp,
      sellingPrice,
      gstRate,
      amount,
    });
  }

  const subtotal = Math.round(items.reduce((s, i) => s + i.purchaseRate * i.qty, 0) * 100) / 100;
  const gstAmount = Math.round(items.reduce((s, i) => s + i.purchaseRate * i.qty * (i.gstRate / 100), 0) * 100) / 100;
  const discount = parseNumber(input.discount ?? 0, 0, subtotal + gstAmount) ?? 0;
  const total = Math.max(0, Math.round((subtotal + gstAmount - discount) * 100) / 100);

  const paymentStatus = ["Paid", "Pending", "Partial"].includes(input.paymentStatus)
    ? input.paymentStatus
    : "Pending";
  const paidRaw = parseNumber(input.paidAmount ?? 0, 0, total) ?? 0;
  const paidAmount = paymentStatus === "Paid" ? total : paymentStatus === "Pending" ? 0 : paidRaw;

  return {
    data: {
      billNo,
      billDate,
      agentId: isId(input.agentId) ? input.agentId : "",
      agentName: cleanStr(input.agentName, 140),
      items,
      subtotal,
      gstAmount,
      discount,
      total,
      paidAmount,
      paymentStatus,
      paymentMethod: cleanStr(input.paymentMethod || "Credit", 30),
      notes: cleanStr(input.notes, 400),
    },
  };
}

export function parseGrievance(input) {
  const name = cleanStr(input?.name, 80);
  const email = cleanStr(input?.email, 120).toLowerCase();
  const phone = normalizePhone(input?.phone);
  const orderId = cleanStr(input?.orderId, 40);
  const category = GRIEVANCE_CATEGORIES.includes(input?.category)
    ? input.category
    : GRIEVANCE_CATEGORIES[0];
  const message = cleanStr(input?.message, 1500);

  if (name.length < 2) return { error: "Please enter your full name." };
  if (!isEmail(email)) return { error: "Please enter a valid email address." };
  if (phone && !PHONE_RE.test(phone)) return { error: "Please enter a valid 10-digit mobile number." };
  if (message.length < 10) return { error: "Please enter at least 10 characters in your message." };
  if (input?.consent !== true && input?.consent !== "true") {
    return { error: "Please accept the DPDP Privacy Notice consent checkbox." };
  }

  return {
    data: {
      name,
      email,
      phone,
      orderId,
      category,
      message,
      consentVersion: POLICY_VERSION,
      consentAt: new Date(),
    },
  };
}

// Neutralize CSV formula injection (Excel/Sheets)
export function csvCell(value) {
  let s = String(value ?? "").replace(/\r?\n/g, " ");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

export function formatINR(amount) {
  const n = Number(amount || 0);
  return `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// Accurate Indian pharmacy GST & margin math (ex-GST vs ex-GST, incl. Free Qty scheme)
export function calcPharmacyMargin({
  purchaseRate = 0,
  qty = 1,
  freeQty = 0,
  mrp = 0,
  sellingPrice = 0,
  gstRate = 12,
} = {}) {
  const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
  const billedQty = Math.max(1, Math.floor(Number(qty || 1)));
  const free = Math.max(0, Math.floor(Number(freeQty || 0)));
  const totalUnits = billedQty + free;
  const rate = Math.max(0, Number(purchaseRate || 0));
  const gst = Math.max(0, Number(gstRate || 0));
  const mrpNum = Math.max(0, Number(mrp || 0));
  const sell = Math.max(0, Number(sellingPrice !== "" && sellingPrice !== null ? sellingPrice : mrpNum));

  const lineTaxable = rate * billedQty;
  const linePurchaseGst = lineTaxable * (gst / 100);
  const lineGrossPurchase = lineTaxable + linePurchaseGst;

  const effExGstCost = lineTaxable / totalUnits;
  const effLandingCost = lineGrossPurchase / totalUnits;
  const inputItcPerUnit = linePurchaseGst / totalUnits;

  const exGstSell = gst > 0 ? sell / (1 + gst / 100) : sell;
  const outputGstPerUnit = sell - exGstSell;
  const netGstPerUnit = outputGstPerUnit - inputItcPerUnit;

  const profitPerUnit = exGstSell - effExGstCost;
  const marginPct = exGstSell > 0 ? (profitPerUnit / exGstSell) * 100 : 0;
  const markupPct = effExGstCost > 0 ? (profitPerUnit / effExGstCost) * 100 : 0;
  const totalProfit = profitPerUnit * totalUnits;

  return {
    billedQty,
    free,
    totalUnits,
    lineTaxable: r2(lineTaxable),
    linePurchaseGst: r2(linePurchaseGst),
    lineGrossPurchase: r2(lineGrossPurchase),
    effExGstCost: r2(effExGstCost),
    effLandingCost: r2(effLandingCost),
    inputItcPerUnit: r2(inputItcPerUnit),
    sell: r2(sell),
    exGstSell: r2(exGstSell),
    outputGstPerUnit: r2(outputGstPerUnit),
    netGstPerUnit: r2(netGstPerUnit),
    profitPerUnit: r2(profitPerUnit),
    marginPct: Math.round(marginPct * 10) / 10,
    markupPct: Math.round(markupPct * 10) / 10,
    totalProfit: r2(totalProfit),
    hasData: rate > 0 && sell > 0,
    aboveMrp: mrpNum > 0 && sell > mrpNum,
  };
}

const ONES = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
  "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
  "Seventeen", "Eighteen", "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function twoDigitsToWords(n) {
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? " " + ONES[n % 10] : ""}`;
}

function intToIndianWords(num) {
  let n = Math.floor(Math.abs(num));
  if (n === 0) return "Zero";
  const parts = [];
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  const hundred = Math.floor(n / 100);
  n %= 100;
  if (crore) parts.push(`${intToIndianWords(crore)} Crore`);
  if (lakh) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (hundred) parts.push(`${ONES[hundred]} Hundred`);
  if (n) parts.push(twoDigitsToWords(n));
  return parts.join(" ");
}

export function amountInWordsINR(amount) {
  const val = Math.max(0, Number(amount || 0));
  const rupees = Math.floor(val);
  const paise = Math.round((val - rupees) * 100);
  const rupeeText = `Rupees ${intToIndianWords(rupees)}`;
  return paise > 0
    ? `${rupeeText} and ${twoDigitsToWords(paise)} Paise Only`
    : `${rupeeText} Only`;
}

export function formatDateIN(value, withTime = false) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return withTime
    ? d.toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : d.toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
}

export function daysSince(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400e3));
}

export function indianFY(date = new Date()) {
  const y = date.getFullYear();
  const m = date.getMonth(); // 0-based; April = 3
  const start = m >= 3 ? y : y - 1;
  return `${String(start).slice(-2)}-${String(start + 1).slice(-2)}`;
}

export function isNearExpiry(expiryYYYYMM, months = 3) {
  if (!expiryYYYYMM || !EXPIRY_RE.test(expiryYYYYMM)) return false;
  const [y, m] = expiryYYYYMM.split("-").map(Number);
  const exp = new Date(y, m, 0, 23, 59, 59); // end of month
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() + months);
  return exp <= cutoff;
}

export function isExpired(expiryYYYYMM) {
  if (!expiryYYYYMM || !EXPIRY_RE.test(expiryYYYYMM)) return false;
  const [y, m] = expiryYYYYMM.split("-").map(Number);
  const exp = new Date(y, m, 0, 23, 59, 59);
  return exp < new Date();
}

const RX_MAGIC = {
  "image/jpeg": { sig: "ffd8ff", ext: "jpg" },
  "image/png": { sig: "89504e47", ext: "png" },
  "application/pdf": { sig: "25504446", ext: "pdf" },
};

const IMG_MAGIC = {
  "image/jpeg": { sig: "ffd8ff", ext: "jpg" },
  "image/png": { sig: "89504e47", ext: "png" },
  "image/webp": { sig: "52494646", ext: "webp" }, // RIFF....WEBP
};

export async function validateUploadedFile(file, kind = "rx", maxBytes = 2 * 1024 * 1024) {
  if (!file || typeof file.arrayBuffer !== "function") {
    return { error: "Please upload a valid file." };
  }
  const map = kind === "image" ? IMG_MAGIC : RX_MAGIC;
  const meta = map[file.type];
  if (!meta) {
    return {
      error:
        kind === "image"
          ? "Only JPG, PNG, or WEBP images are allowed."
          : "Only JPG, PNG, or PDF prescriptions are allowed.",
    };
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.length === 0) return { error: "Uploaded file is empty." };
  if (buffer.length > maxBytes) {
    return { error: `File size must be under ${Math.round(maxBytes / (1024 * 1024))}MB.` };
  }
  const hex = buffer.toString("hex", 0, 12);
  if (!hex.startsWith(meta.sig)) return { error: "File content does not match its declared type." };
  if (file.type === "image/webp" && buffer.toString("ascii", 8, 12) !== "WEBP") {
    return { error: "Invalid WEBP image file" };
  }
  return { data: buffer, type: file.type, ext: meta.ext };
}

/**
 * Exact integer math for pharmacy Strip/Pack + Loose Tablet/Unit inventory.
 * Zero floating-point drift: stock = sealed packs, looseUnits = opened units (0..unitsPerPack-1).
 */
export function calcLooseStockChange({
  stock = 0,
  looseUnits = 0,
  unitsPerPack = 1,
  qty = 1,
  sellMode = "PACK",
}) {
  const packSize = Math.max(1, Math.floor(Number(unitsPerPack || 1)));
  const curStock = Math.max(0, Math.floor(Number(stock || 0)));
  const curLoose = Math.max(0, Math.floor(Number(looseUnits || 0)));
  const q = Math.max(1, Math.floor(Number(qty || 1)));
  const totalBefore = curStock * packSize + curLoose;
  const deduct = sellMode === "LOOSE" && packSize > 1 ? q : q * packSize;
  const totalAfter = totalBefore - deduct;
  if (totalAfter < 0) {
    return { error: "Insufficient stock", availableTotal: totalBefore, availablePacks: curStock };
  }
  return {
    nextStock: Math.floor(totalAfter / packSize),
    nextLoose: totalAfter % packSize,
    deductedUnits: deduct,
    totalAfter,
  };
}

export function formatPackStock(product) {
  const stock = Math.max(0, Math.floor(Number(product?.stock || 0)));
  const packSize = Math.max(1, Math.floor(Number(product?.unitsPerPack || 1)));
  const loose = Math.max(0, Math.floor(Number(product?.looseUnits || 0)));
  const label = product?.unitLabel || "Tab";
  if (packSize > 1 && loose > 0) {
    return `${stock} + ${loose} ${label}`;
  }
  return `${stock}`;
}
