import { q } from "./connection";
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
  const keys = ["main", ...SECTION_KEYS];
  const rows = await q(
    "SELECT key, data, stock_last_updated_at FROM store_settings WHERE key = ANY($1::text[])",
    [keys]
  );
  if (!rows.length) return { ...DEFAULT_SETTINGS };

  const byKey = new Map(rows.map((r) => [r.key, r]));
  const merged = { ...DEFAULT_SETTINGS };

  for (const key of keys) {
    const row = byKey.get(key);
    if (!row) continue;
    Object.assign(merged, row.data || {});
    if (row.stock_last_updated_at) merged.stockLastUpdatedAt = row.stock_last_updated_at;
  }
  return merged;
}

export async function saveSettings(data, onlySection = null) {
  const grouped = splitIntoSections(data);
  const targets =
    onlySection && grouped[onlySection]
      ? [[onlySection, grouped[onlySection]]]
      : Object.entries(grouped);

  for (const [sec, chunk] of targets) {
    await q(
      `INSERT INTO store_settings (key, data) VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET data = $2`,
      [sec, JSON.stringify(chunk)]
    );
  }
}

export async function markStockVerified() {
  const now = new Date();
  await q(
    `INSERT INTO store_settings (key, data, stock_last_updated_at) VALUES ('operations', '{}'::jsonb, $1)
     ON CONFLICT (key) DO UPDATE SET stock_last_updated_at = $1`,
    [now]
  );
  return now;
}
