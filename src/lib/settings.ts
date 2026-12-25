import { db } from "./env";

export interface Settings {
  shop_paused: boolean;
  shipping_home_cents: number;
  shipping_world_cents: number;
  shipping_us_cents: number;
  us_duty_percent: number;
}

const DEFAULTS: Settings = {
  shop_paused: false,
  shipping_home_cents: 500,
  shipping_world_cents: 1500,
  shipping_us_cents: 2500,
  us_duty_percent: 15,
};

export async function getSettings(): Promise<Settings> {
  const { results } = await db().prepare("SELECT key, value FROM settings").all<{ key: string; value: string }>();
  const s: Settings = { ...DEFAULTS };
  for (const { key, value } of results) {
    if (key === "shop_paused") s.shop_paused = value === "1";
    else if (key in s) (s as unknown as Record<string, number>)[key] = Number(value);
  }
  return s;
}

export async function saveSettings(patch: Partial<Settings>) {
  const stmt = db().prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  );
  const rows = Object.entries(patch).map(([k, v]) =>
    stmt.bind(k, typeof v === "boolean" ? (v ? "1" : "0") : String(v)),
  );
  if (rows.length) await db().batch(rows);
}
