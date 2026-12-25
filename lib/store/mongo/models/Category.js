import mongoose from "mongoose";

const CategorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 60 },
    description: { type: String, default: "", maxlength: 180 },
    parentId: { type: String, default: "" },
    hsn: { type: String, default: "3004", maxlength: 12 },
    defaultGst: { type: Number, default: 12, min: 0, max: 100 },
    defaultSchedule: { type: String, enum: ["OTC", "H", "H1", "X"], default: "OTC" },
    defaultLowStock: { type: Number, default: 10, min: 0 },
    defaultPackUnit: { type: String, default: "", maxlength: 60 },
    defaultCountry: { type: String, default: "India", maxlength: 60 },
    extraHsn: {
      type: [
        {
          code: { type: String, required: true, maxlength: 12 },
          gst: { type: Number, default: 12, min: 0, max: 100 },
          label: { type: String, default: "", maxlength: 60 },
          active: { type: Boolean, default: true },
        },
      ],
      default: [],
    },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// HMR guard: recompile if new preset paths were added during dev
if (mongoose.models.Category && !mongoose.models.Category.schema.path("extraHsn")) {
  delete mongoose.models.Category;
}

export default mongoose.models.Category || mongoose.model("Category", CategorySchema);
