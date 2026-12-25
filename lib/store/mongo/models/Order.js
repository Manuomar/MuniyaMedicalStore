import mongoose from "mongoose";
import { POLICY_VERSION } from "../../../constants";

const OrderItemSchema = new mongoose.Schema(
  {
    pid: String,
    name: String,
    genericName: String,
    manufacturer: String,
    packSize: String,
    batchNo: String,
    expiryDate: String,
    hsn: String,
    gstRate: Number,
    mrp: Number,
    price: Number,
    qty: Number,
    schedule: String,
  },
  { _id: false }
);

const TrackingEventSchema = new mongoose.Schema(
  {
    status: String,
    note: { type: String, default: "" },
    by: { type: String, default: "" },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const OrderSchema = new mongoose.Schema(
  {
    invoiceNo: { type: String, index: true },
    email: { type: String, index: true },
    name: String,
    phone: String,
    address: String,
    items: [OrderItemSchema],
    subtotal: Number,
    discount: { type: Number, default: 0 },
    gstAmount: Number,
    deliveryFee: { type: Number, default: 0 },
    total: Number,
    source: { type: String, default: "ONLINE", enum: ["ONLINE", "POS"] },
    paymentMethod: { type: String, default: "COD" },
    paymentStatus: { type: String, default: "Pending", enum: ["Paid", "Pending"] },
    paymentRef: { type: String, default: "" },
    cashReceived: { type: Number, default: 0 },
    changeReturned: { type: Number, default: 0 },
    status: {
      type: String,
      default: "Pending",
      enum: ["Pending", "Awaiting Rx", "Processing", "Out for Delivery", "Delivered", "Cancelled"],
    },
    rxRequired: { type: Boolean, default: false },
    rxFile: { id: String, type: { type: String } },
    rxStatus: {
      type: String,
      default: "Not Required",
      enum: ["Not Required", "Pending", "Verified", "Rejected"],
    },
    rxNote: { type: String, default: "" },
    rxVerifiedBy: { type: String, default: "" },
    rxVerifiedAt: { type: Date, default: null },
    prescriberName: { type: String, default: "" },
    prescriberAddress: { type: String, default: "" },
    trackingNote: { type: String, default: "" },
    trackingHistory: { type: [TrackingEventSchema], default: [] },
    consentAt: { type: Date, default: Date.now },
    consentVersion: { type: String, default: POLICY_VERSION },
  },
  { timestamps: true }
);

const REQUIRED_PATHS = ["source", "discount", "paymentStatus", "paymentRef", "cashReceived", "changeReturned"];
const cachedOrder = mongoose.models.Order;
if (cachedOrder && REQUIRED_PATHS.some((k) => !cachedOrder.schema.path(k))) {
  mongoose.deleteModel("Order");
}

export default mongoose.models.Order || mongoose.model("Order", OrderSchema);
