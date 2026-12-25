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

export async function restoreStock(items) {
  for (const i of items || []) {
    if (i?.sellMode === "LOOSE") {
      const prod = await Product.findById(i.pid).lean();
      if (!prod) continue;
      const packSize = Math.max(1, Math.floor(Number(prod.unitsPerPack || 1)));
      const totalAfter =
        Math.max(0, Number(prod.stock || 0)) * packSize +
        Math.max(0, Number(prod.looseUnits || 0)) +
        Math.max(0, Math.floor(Number(i.qty || 0)));
      await Product.updateOne(
        { _id: i.pid },
        {
          $set: {
            stock: Math.floor(totalAfter / packSize),
            looseUnits: totalAfter % packSize,
          },
        }
      );
    } else {
      await Product.updateOne({ _id: i.pid }, { $inc: { stock: i.qty } });
    }
  }
}
