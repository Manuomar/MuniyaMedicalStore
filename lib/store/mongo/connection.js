import mongoose from "mongoose";
import Product from "./models/Product";
import Counter from "./models/Counter";

export const init = () =>
  (globalThis.__muniyaMongoConn ??= mongoose
    .connect(process.env.MONGODB_URI, { bufferCommands: false })
    .catch((e) => {
      globalThis.__muniyaMongoConn = null;
      throw e;
    }));

export const plain = (d) => d && { ...d, _id: String(d._id) };

export const many = async (query) => (await query.lean()).map(plain);

export async function nextSeq(name) {
  const c = await Counter.findByIdAndUpdate(
    name,
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  ).lean();
  return c.seq;
}

export const restoreStock = (items) =>
  Promise.all(
    items.map((i) => Product.updateOne({ _id: i.pid }, { $inc: { stock: i.qty } }))
  );
