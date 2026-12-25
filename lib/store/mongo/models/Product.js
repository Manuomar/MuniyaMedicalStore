import mongoose from "mongoose";

const ProductSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 120 },
    genericName: { type: String, default: "", maxlength: 160 },
    category: { type: String, default: "Medicines", maxlength: 60 },
    manufacturer: { type: String, default: "", maxlength: 120 },
    packSize: { type: String, default: "", maxlength: 60 },
    countryOfOrigin: { type: String, default: "India", maxlength: 60 },
    mrp: { type: Number, required: true, min: 0 },
    price: { type: Number, required: true, min: 0 },
    ptr: { type: Number, default: null }, // Price to Retailer (Hospital mode)
    ptc: { type: Number, default: null }, // Price to Consumer (Hospital mode)
    gstRate: { type: Number, default: 12 },
    hsn: { type: String, default: "3004", maxlength: 12 },
    gtin: { type: String, default: "", maxlength: 32 }, // Optional H2 track & trace
    stock: { type: Number, default: 0, min: 0 },
    lowStockAt: { type: Number, default: 10, min: 0 },
    unitsPerPack: { type: Number, default: 1, min: 1 },
    unitLabel: { type: String, default: "Unit", maxlength: 20 },
    allowLooseSale: { type: Boolean, default: false },
    looseUnits: { type: Number, default: 0, min: 0 },
    batchNo: { type: String, default: "", maxlength: 40 },
    expiryDate: { type: String, default: "", maxlength: 10 }, // YYYY-MM
    schedule: { type: String, default: "OTC", enum: ["OTC", "H", "H1", "X"] },
    rx: { type: Boolean, default: false },
    storageInfo: { type: String, default: "", maxlength: 240 },
    imageUrl: { type: String, default: "", maxlength: 500 },
    agentId: { type: String, default: "" },
    agentName: { type: String, default: "" },
    purchasePrice: { type: Number, default: null },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// HMR guard: recompile if loose-selling paths were added during dev
if (mongoose.models.Product && !mongoose.models.Product.schema.path("unitsPerPack")) {
  delete mongoose.models.Product;
}

export default mongoose.models.Product || mongoose.model("Product", ProductSchema);
