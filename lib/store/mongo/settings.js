import Settings from "./models/Settings";
import { DEFAULT_SETTINGS, SETTINGS_SECTIONS } from "../../constants";

const SECTION_KEYS = Object.keys(SETTINGS_SECTIONS);

function splitIntoSections(data = {}) {
  const grouped = {};
  for (const [sec, fields] of Object.entries(SETTINGS_SECTIONS)) {
    const chunk = {};
    for (const f of fields) {
      if (data[f] !== undefined) chunk[f] = data[f];
    }
    if (Object.keys(chunk).length) grouped[sec] = chunk;
  }
  return grouped;
}

export async function getSettings() {
  const docs = await Settings.find({
    _key: { $in: ["main", ...SECTION_KEYS] },
  }).lean();
  if (!docs.length) return { ...DEFAULT_SETTINGS };

  const byKey = new Map(docs.map((d) => [d._key, d]));
  const merged = { ...DEFAULT_SETTINGS };

  // Start from legacy "main" doc if present, then overlay structured section docs
  for (const key of ["main", ...SECTION_KEYS]) {
    const doc = byKey.get(key);
    if (!doc) continue;
    const { _id, _key, __v, createdAt, updatedAt, ...rest } = doc;
    for (const [k, v] of Object.entries(rest)) {
      if (v !== undefined) merged[k] = v;
    }
  }
  return merged;
}

export async function saveSettings(data, onlySection = null) {
  const grouped = splitIntoSections(data);
  const targets =
    onlySection && grouped[onlySection]
      ? [[onlySection, grouped[onlySection]]]
      : Object.entries(grouped);

  await Promise.all(
    targets.map(([sec, chunk]) =>
      Settings.updateOne({ _key: sec }, { $set: chunk }, { upsert: true })
    )
  );
}

export async function markStockVerified() {
  const now = new Date();
  await Settings.updateOne(
    { _key: "operations" },
    { $set: { stockLastUpdatedAt: now } },
    { upsert: true }
  );
  return now;
}
