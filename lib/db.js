import * as mongo from "./store/mongo";
import * as postgres from "./store/postgres";
import * as mysql from "./store/mysql";
import { CATEGORIES, DEFAULT_SETTINGS } from "./constants";

export async function db() {
  const type = (process.env.DB_TYPE || "mongo").toLowerCase();
  const store = { mongo, postgres, mysql }[type];
  if (!store) throw new Error("DB_TYPE must be 'mongo', 'postgres', or 'mysql'.");
  await store.init();
  return store;
}

export const serialize = (value) => JSON.parse(JSON.stringify(value));

export async function getSafeSettings() {
  try {
    const s = await (await db()).getSettings();
    return { ...DEFAULT_SETTINGS, ...(s || {}) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function getPublicStoreData() {
  try {
    const store = await db();
    const [products, settings, rawCategories] = await Promise.all([
      store.listProducts({ includeInactive: false }),
      store.getSettings(),
      typeof store.listCategories === "function"
        ? store.listCategories().catch(() => [])
        : Promise.resolve([]),
    ]);
    const activeCats = Array.isArray(rawCategories)
      ? rawCategories.filter((c) => c && c.active !== false && c.name).map((c) => c.name)
      : [];
    return {
      products: serialize(products),
      settings: serialize({ ...DEFAULT_SETTINGS, ...(settings || {}) }),
      categories: activeCats.length > 0 ? activeCats : [...CATEGORIES],
      dbError: null,
    };
  } catch (err) {
    console.error("Database fetch error:", err?.message || err);
    return {
      products: [],
      settings: { ...DEFAULT_SETTINGS },
      categories: [...CATEGORIES],
      dbError: "Unable to connect to the database. Please try again shortly.",
    };
  }
}
