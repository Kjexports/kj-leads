import { and, eq, sql, type SQL } from "drizzle-orm";
import { getDb, schema } from "@/db";

export type ClientFilters = {
  q?: string;
  country?: string;
  brand?: string;
  status?: string;
  handledBy?: string;
  archived?: string; // "1" = show archived only
  review?: string; // "1" = needs review only
  stopped?: string; // "1" = stopped only, "0" = not stopped
};

export function readFilters(sp: Record<string, string | string[] | undefined>): ClientFilters {
  const one = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  };
  return {
    q: one("q"),
    country: one("country"),
    brand: one("brand"),
    status: one("status"),
    handledBy: one("handledBy"),
    archived: one("archived"),
    review: one("review"),
    stopped: one("stopped"),
  };
}

export function filterWhere(f: ClientFilters): SQL | undefined {
  const c = schema.clients;
  const parts: SQL[] = [eq(c.archived, f.archived === "1")];
  if (f.q) {
    const like = `%${f.q.replace(/[%_\\]/g, (m) => "\\" + m)}%`;
    const digits = f.q.replace(/\D/g, "");
    parts.push(sql`(
      ${c.name} ilike ${like} or ${c.company} ilike ${like} or ${c.city} ilike ${like}
      or ${c.whatsapp} ilike ${like} or array_to_string(${c.emails}, ' ') ilike ${like}
      or array_to_string(${c.phones}, ' ') ilike ${like} or ${c.productsText} ilike ${like}
      ${digits.length >= 5 ? sql`or regexp_replace(coalesce(${c.whatsapp}, ''), '\\D', '', 'g') like ${"%" + digits + "%"}` : sql``}
    )`);
  }
  if (f.country) parts.push(sql`lower(${c.country}) = lower(${f.country})`);
  if (f.brand) parts.push(sql`exists (select 1 from unnest(${c.brands}) b where lower(b) = lower(${f.brand}))`);
  if (f.status) parts.push(eq(c.status, f.status));
  if (f.handledBy === "-") parts.push(sql`coalesce(${c.handledBy}, '') = ''`);
  else if (f.handledBy) parts.push(eq(c.handledBy, f.handledBy));
  if (f.review === "1") parts.push(eq(c.needsReview, true));
  if (f.stopped === "1") parts.push(eq(c.stopped, true));
  if (f.stopped === "0") parts.push(eq(c.stopped, false));
  return and(...parts);
}

export function filtersToQuery(f: ClientFilters, extra: Record<string, string> = {}) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...f, ...extra })) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** Values for the filter dropdowns. */
export async function filterOptions() {
  const db = getDb();
  const [countries, brands] = await Promise.all([
    db.execute(sql`select distinct country as v from clients where coalesce(country, '') <> '' order by 1`),
    db.execute(sql`select distinct b as v from clients, unnest(brands) b where b <> '' order by 1`),
  ]);
  const vals = (r: unknown) => Array.from(r as Iterable<{ v: string }>).map((x) => x.v);
  return { countries: vals(countries), brands: vals(brands) };
}
