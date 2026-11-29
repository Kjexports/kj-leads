export function str(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export function strOrNull(fd: FormData, key: string): string | null {
  return str(fd, key) || null;
}

/** Splits a textarea / comma list into clean values. */
export function list(fd: FormData, key: string): string[] {
  const all = fd.getAll(key).filter((v): v is string => typeof v === "string");
  const parts = all.flatMap((v) => v.split(/[\n,;]+/));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of parts) {
    const s = p.trim();
    if (s && !seen.has(s.toLowerCase())) {
      seen.add(s.toLowerCase());
      out.push(s);
    }
  }
  return out;
}

export function isoDateOrNull(v: string): string | null {
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
}

export type FormState = { ok?: boolean; error?: string; message?: string } | undefined;
