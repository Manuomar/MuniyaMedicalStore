import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { DEFAULT_SETTINGS, POLICY_VERSION, SAMPLE_OTC_PRODUCTS } from "../lib/constants.js";
import { indianFY } from "../lib/validate.js";

// Load .env.local without extra deps
const envPath = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
  }
}

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("ERROR: MONGODB_URI .env.local mein set nahi hai.");
  process.exit(1);
}

const Product =
  mongoose.models.Product ||
  mongoose.model("Product", new mongoose.Schema({}, { strict: false, timestamps: true }));
const Settings =
  mongoose.models.Settings ||
  mongoose.model("Settings", new mongoose.Schema({}, { strict: false, timestamps: true }));
const User =
  mongoose.models.User ||
  mongoose.model("User", new mongoose.Schema({}, { strict: false, timestamps: true }));
const Order =
  mongoose.models.Order ||
  mongoose.model("Order", new mongoose.Schema({}, { strict: false, timestamps: true }));
const H1Entry =
  mongoose.models.H1Entry ||
  mongoose.model("H1Entry", new mongoose.Schema({}, { strict: false, timestamps: true }));
const Grievance =
  mongoose.models.Grievance ||
  mongoose.model("Grievance", new mongoose.Schema({}, { strict: false, timestamps: true }));
const Counter =
  mongoose.models.Counter ||
  mongoose.model("Counter", new mongoose.Schema({ _id: String, seq: Number }));

async function run() {
  await mongoose.connect(uri);
  console.log("Connected to MongoDB.");

  // 1. Settings (safe demo pharmacy details — edit anytime from /admin Settings!)
  const demoSettings = {
    ...DEFAULT_SETTINGS,
    storeName: "Muniya Medical Store",
    legalName: "Muniya Medical Store",
    tagline: "Your health, our priority",
    phone: "+91 70844 33206",
    whatsapp: "917084433206",
    email: "support@muniyamedical.example",
    address: "Pailani Bus Stop, Bharuwa Sumerpur",
    cityStatePin: "Bharuwa Sumerpur, Uttar Pradesh",
    timings: "Mon–Sun: 8:00 AM – 10:00 PM",
    licenceHolderName: "Neeraj Gupta",
    licenceHolderAddress: "Pailani Bus Stop, Bharuwa Sumerpur, Uttar Pradesh",
    drugLicense20: "",
    drugLicense20Valid: "",
    drugLicense21: "",
    drugLicense21Valid: "",
    fssaiNo: "",
    fssaiValid: "",
    gstin: "",
    stockLastUpdatedAt: new Date(),
    pharmacists: [],
    grievanceName: "Neeraj Gupta",
    grievanceDesignation: "Proprietor",
    grievanceEmail: "",
    grievancePhone: "+91 70844 33206",
    grievanceAddress: "Pailani Bus Stop, Bharuwa Sumerpur, Uttar Pradesh",
  };

  await Settings.updateOne({ _key: "main" }, { $setOnInsert: demoSettings }, { upsert: true });
  await Settings.updateOne({ _key: "main" }, { $set: { stockLastUpdatedAt: new Date() } });
  console.log("Settings seeded/refreshed.");

  // 2. Sample Products (OTC + Sch H + Sch H1 + 1 Sch X In-Store Only example)
  const extraDemo = [
    {
      name: "Pantoprazole 40mg Gastro-Resistant (Demo)",
      genericName: "Pantoprazole Sodium IP 40mg",
      category: "Digestive Care",
      manufacturer: "Demo Pharma India Ltd",
      packSize: "Strip of 15 Tablets",
      countryOfOrigin: "India",
      mrp: 112,
      price: 98,
      ptr: 72,
      ptc: 98,
      gstRate: 12,
      hsn: "3004",
      stock: 45,
      lowStockAt: 10,
      batchNo: "PT2603G",
      expiryDate: "2028-05",
      schedule: "H",
      storageInfo: "Store below 25°C away from moisture.",
      active: true,
    },
    {
      name: "Sample Controlled Drug (Sch X — In-Store Only)",
      genericName: "Demo Restricted Entry (Online Sale Blocked)",
      category: "Medicines",
      manufacturer: "Demo Pharma India Ltd",
      packSize: "Strip of 10 Tablets",
      countryOfOrigin: "India",
      mrp: 220,
      price: 220,
      ptr: 165,
      ptc: 220,
      gstRate: 12,
      hsn: "3004",
      stock: 5,
      lowStockAt: 5,
      batchNo: "SX2601Z",
      expiryDate: "2027-02", // Near expiry demo alert!
      schedule: "X",
      storageInfo: "Schedule X — Strictly in-store only with special license & valid prescription.",
      active: true,
    },
  ];

  let prodAdded = 0;
  for (const item of [...SAMPLE_OTC_PRODUCTS, ...extraDemo]) {
    const exists = await Product.findOne({ name: item.name }).lean();
    if (!exists) {
      await Product.create({ ...item, rx: item.schedule !== "OTC" });
      prodAdded++;
    }
  }
  console.log(`Products seeded (+${prodAdded} new).`);

  // 3. Demo Customer Account (Email + Password login test!)
  const demoEmail = "demo@muniyamedical.example";
  const existingUser = await User.findOne({ email: demoEmail }).lean();
  if (!existingUser) {
    await User.create({
      name: "Rahul Demo",
      email: demoEmail,
      phone: "9876543210",
      passwordHash: await bcrypt.hash("DemoPass@123", 12),
      consentAt: new Date(),
      consentVersion: POLICY_VERSION,
    });
    console.log("Demo customer user created: demo@muniyamedical.example / DemoPass@123");
  } else {
    console.log("Demo customer user already exists.");
  }

  // 4. Demo Orders + H1 Register + Grievance (only if collection is empty)
  const fy = indianFY();
  if ((await Order.countDocuments()) === 0) {
    const otcProd = await Product.findOne({ schedule: "OTC" }).lean();
    const h1Prod = await Product.findOne({ schedule: "H1" }).lean();

    const o1 = await Order.create({
      invoiceNo: `MMS/${fy}/0001`,
      email: demoEmail,
      name: "Rahul Demo",
      phone: "9876543210",
      address: "22, Gomti Nagar, Lucknow, UP - 226010",
      items: [
        {
          pid: String(otcProd._id),
          name: otcProd.name,
          genericName: otcProd.genericName,
          manufacturer: otcProd.manufacturer,
          packSize: otcProd.packSize,
          batchNo: otcProd.batchNo,
          expiryDate: otcProd.expiryDate,
          hsn: otcProd.hsn,
          gstRate: otcProd.gstRate,
          mrp: otcProd.mrp,
          price: otcProd.price,
          qty: 2,
          schedule: "OTC",
        },
      ],
      subtotal: otcProd.price * 2,
      gstAmount: Math.round((otcProd.price * 2 - (otcProd.price * 2) / 1.12) * 100) / 100,
      deliveryFee: 30,
      total: otcProd.price * 2 + 30,
      paymentMethod: "COD",
      status: "Delivered",
      rxRequired: false,
      rxStatus: "Not Required",
      consentAt: new Date(),
      consentVersion: POLICY_VERSION,
    });

    const o2 = await Order.create({
      invoiceNo: `MMS/${fy}/0002`,
      email: demoEmail,
      name: "Rahul Demo",
      phone: "9876543210",
      address: "22, Gomti Nagar, Lucknow, UP - 226010",
      items: [
        {
          pid: String(h1Prod._id),
          name: h1Prod.name,
          genericName: h1Prod.genericName,
          manufacturer: h1Prod.manufacturer,
          packSize: h1Prod.packSize,
          batchNo: h1Prod.batchNo,
          expiryDate: h1Prod.expiryDate,
          hsn: h1Prod.hsn,
          gstRate: h1Prod.gstRate,
          mrp: h1Prod.mrp,
          price: h1Prod.price,
          qty: 1,
          schedule: "H1",
        },
      ],
      subtotal: h1Prod.price,
      gstAmount: Math.round((h1Prod.price - h1Prod.price / 1.12) * 100) / 100,
      deliveryFee: 30,
      total: h1Prod.price + 30,
      paymentMethod: "COD",
      status: "Processing",
      rxRequired: true,
      rxStatus: "Verified",
      rxNote: "Prescription verified by demo pharmacist.",
      rxVerifiedBy: "Dr. Amit Verma, B.Pharm (Demo)",
      rxVerifiedAt: new Date(),
      prescriberName: "Dr. S. K. Mishra, MBBS",
      prescriberAddress: "City Care Clinic, Hazratganj, Lucknow",
      consentAt: new Date(),
      consentVersion: POLICY_VERSION,
    });

    await H1Entry.create({
      serialNo: 1,
      orderId: String(o2._id),
      pid: String(h1Prod._id),
      invoiceNo: o2.invoiceNo,
      supplyDate: new Date(),
      prescriberName: o2.prescriberName,
      prescriberAddress: o2.prescriberAddress,
      patientName: o2.name,
      patientAddress: o2.address,
      medicineName: h1Prod.name,
      batchNo: h1Prod.batchNo,
      expiryDate: h1Prod.expiryDate,
      qty: 1,
      verifiedBy: o2.rxVerifiedBy,
    });

    await Counter.updateOne({ _id: `inv:${fy}` }, { $set: { seq: 2 } }, { upsert: true });
    await Counter.updateOne({ _id: "h1" }, { $set: { seq: 1 } }, { upsert: true });
    console.log("Demo orders & Schedule H1 entry seeded:", o1.invoiceNo, o2.invoiceNo);
  }

  if ((await Grievance.countDocuments()) === 0) {
    await Grievance.create({
      ticketNo: "GRV-0001",
      name: "Demo Customer",
      email: demoEmail,
      phone: "9876543210",
      orderId: `MMS/${fy}/0001`,
      category: "Order / Delivery Delay",
      message: "Sample demo grievance ticket to test 48h SLA tracking in Admin Panel.",
      status: "Open",
      adminNote: "",
      consentAt: new Date(),
      consentVersion: POLICY_VERSION,
    });
    await Counter.updateOne({ _id: "grievance" }, { $set: { seq: 1 } }, { upsert: true });
    console.log("Demo grievance ticket seeded: GRV-0001");
  }

  await mongoose.disconnect();
  console.log("DONE! MongoDB demo data ready.");
}

run().catch((err) => {
  console.error("SEED FAILED:", err);
  process.exit(1);
});
