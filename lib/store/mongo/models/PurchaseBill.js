import mongoose from "mongoose";

const PurchaseItemSchema = new mongoose.Schema(
  {
    pid: { type: String, required: true },
    name: { type: String, required: true },
    batchNo: { type: String, default: "" },
    expiryDate: { type: String, default: "" },
    qty: { type: Number, required: true, min: 1 },
    freeQty: { type: Number, default: 0, min: 0 },
    purchaseRate: { type: Number, required: true, min: 0 },
    mrp: { type: Number, default: 0, min: 0 },
    sellingPrice: { type: Number, default: 0, min: 0 },
    gstRate: { type: Number, default: 12 },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const PurchaseBillSchema = new mongoose.Schema(
  {
    billNo: { type: String, required: true, index: true, maxlength: 60 },
    billDate: { type: String, required: true, maxlength: 20 }, // YYYY-MM-DD
    agentId: { type: String, default: "" },
    agentName: { type: String, default: "", maxlength: 140 },
    items: { type: [PurchaseItemSchema], default: [] },
    subtotal: { type: Number, default: 0 },
    gstAmount: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    paidAmount: { type: Number, default: 0 },
    paymentStatus: {
      type: String,
      default: "Pending",
      enum: ["Paid", "Pending", "Partial"],
    },
    paymentMethod: { type: String, default: "Credit", maxlength: 30 },
    notes: { type: String, default: "", maxlength: 400 },
  },
  { timestamps: true }
);

const cachedBill = mongoose.models.PurchaseBill;
const itemSchema = cachedBill?.schema?.path("items")?.schema;
if (cachedBill && itemSchema && (!itemSchema.path("freeQty") || !itemSchema.path("sellingPrice"))) {
  mongoose.deleteModel("PurchaseBill");
}

export default mongoose.models.PurchaseBill ||
  mongoose.model("PurchaseBill", PurchaseBillSchema);
