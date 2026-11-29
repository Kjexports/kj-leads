import { TIMEZONE } from "./constants";

const dateFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const timeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIMEZONE,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** YYYY-MM-DD for the given instant, in India time. */
export function isoDateIST(d: Date = new Date()): string {
  return dateFmt.format(d);
}

/** HH:MM for the given instant, in India time. */
export function timeIST(d: Date = new Date()): string {
  return timeFmt.format(d);
}

export function todayIST(): string {
  return isoDateIST(new Date());
}

/** Adds days to a YYYY-MM-DD date string. */
export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = Date.parse(fromIso + "T00:00:00Z");
  const b = Date.parse(toIso + "T00:00:00Z");
  return Math.round((b - a) / 86_400_000);
}

const shortFmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
});
const shortFmtYear = new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** "29 Nov" (or "29 Nov 2025" when not this year) for a YYYY-MM-DD string. */
export function formatDay(isoDate: string | null | undefined): string {
  if (!isoDate) return "";
  const dt = new Date(isoDate + "T00:00:00Z");
  if (Number.isNaN(dt.getTime())) return isoDate;
  return isoDate.slice(0, 4) === todayIST().slice(0, 4)
    ? shortFmt.format(dt)
    : shortFmtYear.format(dt);
}

/** Relative label like "today", "yesterday", "3 days ago", "in 2 days". */
export function relativeDay(isoDate: string | null | undefined): string {
  if (!isoDate) return "";
  const diff = daysBetween(todayIST(), isoDate);
  if (diff === 0) return "today";
  if (diff === -1) return "yesterday";
  if (diff === 1) return "tomorrow";
  return diff < 0 ? `${-diff} days ago` : `in ${diff} days`;
}

/** Best-effort parse of dates found in backups (ISO, ms, "DD/MM/YYYY"). */
export function parseLooseDate(v: unknown): Date | null {
  if (v === null || v === undefined || v === "") return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  if (typeof v === "number") {
    const d = new Date(v < 1e12 ? v * 1000 : v);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof v === "object" && v && "seconds" in v) {
    // Firestore-style timestamp
    const s = Number((v as { seconds: unknown }).seconds);
    return Number.isFinite(s) ? new Date(s * 1000) : null;
  }
  const s = String(v).trim();
  if (/^\d{10,13}$/.test(s)) return parseLooseDate(Number(s));
  const dmy = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (dmy) {
    const d = new Date(Date.UTC(+dmy[3], +dmy[2] - 1, +dmy[1]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    // A plain date means that day in India; store it as midday IST.
    return new Date(s + "T12:00:00+05:30");
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Normalises a loose date to YYYY-MM-DD (India time), or null. */
export function toIsoDay(v: unknown): string | null {
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.trim())) return v.trim();
  const d = parseLooseDate(v);
  return d ? isoDateIST(d) : null;
}
