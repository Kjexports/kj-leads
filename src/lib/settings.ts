import { getDb, schema } from "@/db";
import { DEFAULT_SETTINGS, SETTING_KEYS, type SettingsShape } from "./constants";

export async function getSettings(): Promise<SettingsShape> {
  const rows = await getDb().select().from(schema.settings);
  const out = structuredClone(DEFAULT_SETTINGS);
  for (const r of rows) {
    const k = r.key as keyof SettingsShape;
    if (SETTING_KEYS.includes(k) && Array.isArray(r.value)) {
      out[k] = (r.value as unknown[]).map(String);
    }
  }
  return out;
}

export async function saveSetting(key: keyof SettingsShape, values: string[]) {
  const clean = uniqueClean(values);
  await getDb()
    .insert(schema.settings)
    .values({ key, value: clean })
    .onConflictDoUpdate({
      target: schema.settings.key,
      set: { value: clean, updatedAt: new Date() },
    });
}

/** Trims, drops blanks and case-insensitive duplicates, keeps first spelling. */
export function uniqueClean(values: unknown[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    const s = String(v ?? "").trim();
    if (!s) continue;
    const k = s.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(s);
  }
  return out;
}
