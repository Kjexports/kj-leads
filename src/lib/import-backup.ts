import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { NewActivity, NewClient } from "@/db/schema";
import { ACTIVITY_TYPES, DEFAULT_SETTINGS, SETTING_KEYS, type SettingsShape } from "./constants";
import { parseLooseDate, timeIST, toIsoDay } from "./dates";
import { normalisePhone } from "./phone";
import { uniqueClean } from "./settings";

// Imports the staff CRM backup: { clients, activities, followups, settings }.
// - records with isDemo: true are skipped
// - old ids are kept in legacy_ids, so importing the same file again is safe
// - clients with the same WhatsApp number are merged into one
// The report only contains counts and old ids, never names or numbers.

type Rec = Record<string, unknown>;

export type ImportReport = {
  dryRun: boolean;
  clients: { inFile: number; demoSkipped: number; created: number; mergedDuplicates: number; updatedExisting: number; flaggedForReview: number };
  activities: { inFile: number; demoSkipped: number; created: number; alreadyImported: number; missingClient: number };
  followups: { inFile: number; demoSkipped: number; created: number; alreadyImported: number; missingClient: number; noDueDate: number };
  promises: { inFile: number; created: number; alreadyImported: number; missingClient: number };
  settingsUpdated: string[];
  warnings: string[];
};

const ACTIVITY_TYPE_MAP: Record<string, string> = {
  "order / deal update": "Order Update",
  "general communication": "General",
};

// Client fields we map to columns; everything else goes to `extra`.
const CLIENT_KNOWN = new Set([
  "id", "name", "company", "designation", "country", "city", "website", "clientType", "whatsapp",
  "phones", "phonesOriginal", "emails", "brands", "productsText", "categories", "targetMarket",
  "requirements", "status", "handledBy", "leadTemperature", "priority", "notes", "source",
  "archived", "needsReview", "reviewStatus", "deliveryStatus", "missCount", "stopped",
  "createdAt", "updatedAt", "lastActivityAt", "isDemo",
]);
const ACTIVITY_KNOWN = new Set([
  "id", "clientId", "date", "time", "direction", "channel", "type", "brands", "offer", "currency",
  "unit", "summary", "response", "interest", "handledBy", "notes", "nextAction", "products",
  "attachments", "createdAt", "isDemo",
]);
const FOLLOWUP_KNOWN = new Set([
  "id", "clientId", "activityId", "dueDate", "nextAction", "handledBy", "status", "outcome",
  "completedAt", "createdAt", "isDemo",
]);

const s = (v: unknown): string | null => {
  if (v === null || v === undefined) return null;
  const t = String(v).trim();
  return t ? t : null;
};
const arr = (v: unknown): string[] =>
  Array.isArray(v) ? uniqueClean(v.map((x) => (typeof x === "object" && x ? "" : x))) : s(v) ? uniqueClean(String(v).split(/[,;]/)) : [];
const bool = (v: unknown) => v === true || v === "true" || v === 1 || v === "1";
const isDemo = (r: Rec) => bool(r.isDemo);
const pickExtra = (r: Rec, known: Set<string>) => {
  const out: Rec = {};
  for (const [k, v] of Object.entries(r)) {
    if (known.has(k)) continue;
    if (v === "" || v === null || (Array.isArray(v) && v.length === 0)) continue;
    out[k] = v;
  }
  return Object.keys(out).length ? out : null;
};
const asList = (v: unknown): Rec[] => (Array.isArray(v) ? v.filter((x): x is Rec => !!x && typeof x === "object") : []);

function union(a: string[], b: string[]) {
  return uniqueClean([...a, ...b]);
}
function minDate(a: Date | null | undefined, b: Date | null | undefined) {
  if (!a) return b ?? null;
  if (!b) return a;
  return a < b ? a : b;
}
function maxDate(a: Date | null | undefined, b: Date | null | undefined) {
  if (!a) return b ?? null;
  if (!b) return a;
  return a > b ? a : b;
}

type ClientRow = NewClient & { id: string };

/** Merges `b` into `a`: keeps a's filled values, fills blanks from b, unions lists. */
function mergeClient(a: ClientRow, b: ClientRow): ClientRow {
  const fill = <K extends keyof ClientRow>(k: K) => (a[k] === null || a[k] === undefined || a[k] === "" ? b[k] : a[k]);
  const notes = a.notes && b.notes && a.notes !== b.notes ? `${a.notes}\n---\n${b.notes}` : fill("notes");
  const status = !a.status || a.status === "New" ? b.status ?? a.status : a.status;
  const aExtra = (a.extra ?? {}) as Rec;
  const bExtra = (b.extra ?? {}) as Rec;
  return {
    ...a,
    name: fill("name") ?? "",
    company: fill("company"),
    designation: fill("designation"),
    country: fill("country"),
    city: fill("city"),
    website: fill("website"),
    clientType: fill("clientType"),
    whatsapp: fill("whatsapp"),
    phones: union(a.phones ?? [], b.phones ?? []).filter((p) => p !== (a.whatsapp ?? b.whatsapp)),
    emails: union(a.emails ?? [], b.emails ?? []),
    brands: union(a.brands ?? [], b.brands ?? []),
    categories: union(a.categories ?? [], b.categories ?? []),
    productsText: fill("productsText"),
    targetMarket: fill("targetMarket"),
    requirements: fill("requirements"),
    status,
    handledBy: fill("handledBy"),
    leadTemperature: fill("leadTemperature"),
    priority: fill("priority"),
    notes,
    source: fill("source"),
    archived: Boolean(a.archived) && Boolean(b.archived),
    needsReview: Boolean(a.needsReview) || Boolean(b.needsReview),
    createdAt: minDate(a.createdAt as Date, b.createdAt as Date) ?? undefined,
    updatedAt: maxDate(a.updatedAt as Date, b.updatedAt as Date) ?? undefined,
    lastActivityAt: maxDate(a.lastActivityAt as Date, b.lastActivityAt as Date),
    extra: {
      ...bExtra,
      ...aExtra,
      mergedLegacyIds: uniqueClean([
        ...((aExtra.mergedLegacyIds as string[]) ?? []),
        ...((bExtra.mergedLegacyIds as string[]) ?? []),
      ]),
    },
  };
}

function clientFromBackup(r: Rec, warnings: string[]): ClientRow {
  const country = s(r.country);
  const wa = normalisePhone(r.whatsapp, country);
  const phones = uniqueClean(
    [...arr(r.phones), ...arr(r.phonesOriginal)].map((p) => normalisePhone(p, country)?.value ?? p),
  ).filter((p) => p !== wa?.value);
  const legacyId = s(r.id);
  if (r.whatsapp && wa && !wa.confident) warnings.push(`client ${legacyId}: WhatsApp number had no country code, guessed — flagged for review`);
  const extra = pickExtra(r, CLIENT_KNOWN) ?? {};
  if (legacyId) extra.mergedLegacyIds = [legacyId];
  const created = parseLooseDate(r.createdAt) ?? parseLooseDate(r.dateAdded) ?? new Date();
  return {
    id: randomUUID(),
    name: s(r.name) ?? "",
    company: s(r.company),
    designation: s(r.designation),
    country,
    city: s(r.city),
    website: s(r.website),
    clientType: s(r.clientType),
    whatsapp: wa?.value ?? null,
    phones,
    emails: arr(r.emails).map((e) => e.toLowerCase()),
    brands: arr(r.brands),
    categories: arr(r.categories),
    productsText: s(r.productsText) ?? (Array.isArray(r.products) ? arr(r.products).join(", ") || null : null),
    targetMarket: s(r.targetMarket),
    requirements: s(r.requirements),
    status: s(r.status) ?? "New",
    handledBy: s(r.handledBy),
    leadTemperature: s(r.leadTemperature),
    priority: s(r.priority),
    notes: s(r.notes),
    source: s(r.source) ?? "import",
    archived: bool(r.archived),
    needsReview: bool(r.needsReview) || s(r.reviewStatus) === "open" || (!!wa && !wa.confident),
    deliveryStatus: s(r.deliveryStatus) ?? "Not checked",
    missCount: Number(r.missCount) || 0,
    stopped: bool(r.stopped),
    extra,
    createdAt: created,
    updatedAt: parseLooseDate(r.updatedAt) ?? created,
    lastActivityAt: parseLooseDate(r.lastActivityAt),
  };
}

class DryRunRollback extends Error {}

export async function importBackup(data: unknown, opts: { dryRun?: boolean } = {}): Promise<ImportReport> {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Backup must be a JSON object with clients, activities, followups and settings.");
  }
  const d = data as Rec;
  if (!Array.isArray(d.clients)) throw new Error("Backup has no clients list.");

  const report: ImportReport = {
    dryRun: !!opts.dryRun,
    clients: { inFile: 0, demoSkipped: 0, created: 0, mergedDuplicates: 0, updatedExisting: 0, flaggedForReview: 0 },
    activities: { inFile: 0, demoSkipped: 0, created: 0, alreadyImported: 0, missingClient: 0 },
    followups: { inFile: 0, demoSkipped: 0, created: 0, alreadyImported: 0, missingClient: 0, noDueDate: 0 },
    promises: { inFile: 0, created: 0, alreadyImported: 0, missingClient: 0 },
    settingsUpdated: [],
    warnings: [],
  };

  try {
    await getDb().transaction(async (tx) => {
      // ---- existing state ----
      const legacyRows = await tx.select().from(schema.legacyIds);
      const legacy = new Map<string, string>(); // "client:c001" -> uuid
      for (const l of legacyRows) legacy.set(`${l.entity}:${l.legacyId}`, l.targetId);
      const existingClients = (await tx.select().from(schema.clients)) as ClientRow[];
      const byId = new Map<string, ClientRow>(existingClients.map((c) => [c.id, c]));
      const byWa = new Map<string, string>();
      for (const c of existingClients) if (c.whatsapp) byWa.set(c.whatsapp, c.id);
      const newIds = new Set<string>();
      const changedIds = new Set<string>();
      const touched = new Set<string>(); // clients already seen in this file
      const newLegacy: { entity: string; legacyId: string; targetId: string }[] = [];

      // ---- clients ----
      for (const r of asList(d.clients)) {
        report.clients.inFile++;
        if (isDemo(r)) {
          report.clients.demoSkipped++;
          continue;
        }
        const legacyId = s(r.id);
        const incoming = clientFromBackup(r, report.warnings);
        const mappedId = legacyId ? legacy.get(`client:${legacyId}`) : undefined;
        const targetId =
          (mappedId && byId.has(mappedId) ? mappedId : undefined) ??
          (incoming.whatsapp ? byWa.get(incoming.whatsapp) : undefined);

        if (targetId) {
          const merged = mergeClient(byId.get(targetId)!, incoming);
          byId.set(targetId, merged);
          if (touched.has(targetId)) report.clients.mergedDuplicates++;
          else report.clients.updatedExisting++;
          touched.add(targetId);
          if (!newIds.has(targetId)) changedIds.add(targetId);
          if (merged.whatsapp) byWa.set(merged.whatsapp, targetId);
          if (legacyId && !mappedId) {
            legacy.set(`client:${legacyId}`, targetId);
            newLegacy.push({ entity: "client", legacyId, targetId });
          }
        } else {
          byId.set(incoming.id, incoming);
          newIds.add(incoming.id);
          touched.add(incoming.id);
          if (incoming.whatsapp) byWa.set(incoming.whatsapp, incoming.id);
          if (legacyId) {
            legacy.set(`client:${legacyId}`, incoming.id);
            newLegacy.push({ entity: "client", legacyId, targetId: incoming.id });
          }
        }
      }

      const toInsert = [...newIds].map((id) => byId.get(id)!);
      report.clients.created = toInsert.length;
      report.clients.flaggedForReview = toInsert.filter((c) => c.needsReview).length;
      for (const part of chunks(toInsert, 300)) await tx.insert(schema.clients).values(part);
      for (const id of changedIds) {
        const { id: _id, ...rest } = byId.get(id)!;
        void _id;
        await tx.update(schema.clients).set(rest).where(eq(schema.clients.id, id));
      }

      // ---- activities ----
      const acts: (NewActivity & { id: string })[] = [];
      const lastAct = new Map<string, Date>();
      for (const r of asList(d.activities)) {
        report.activities.inFile++;
        if (isDemo(r)) {
          report.activities.demoSkipped++;
          continue;
        }
        const legacyId = s(r.id);
        if (legacyId && legacy.has(`activity:${legacyId}`)) {
          report.activities.alreadyImported++;
          continue;
        }
        const clientId = legacy.get(`client:${s(r.clientId)}`);
        if (!clientId) {
          report.activities.missingClient++;
          continue;
        }
        const createdAt = parseLooseDate(r.createdAt) ?? new Date();
        const date = toIsoDay(r.date) ?? toIsoDay(r.createdAt) ?? toIsoDay(new Date())!;
        const rawType = s(r.type) ?? "General";
        const type =
          ACTIVITY_TYPE_MAP[rawType.toLowerCase()] ??
          (ACTIVITY_TYPES as readonly string[]).find((t) => t.toLowerCase() === rawType.toLowerCase()) ??
          rawType;
        const id = randomUUID();
        acts.push({
          id,
          clientId,
          date,
          time: s(r.time) ?? timeIST(createdAt),
          direction: s(r.direction) ?? "Sent by us",
          channel: s(r.channel) ?? "WhatsApp Business",
          type,
          brands: arr(r.brands),
          offer: s(r.offer),
          currency: s(r.currency),
          unit: s(r.unit),
          summary: s(r.summary),
          response: s(r.response),
          interest: s(r.interest),
          handledBy: s(r.handledBy),
          notes: s(r.notes),
          nextAction: s(r.nextAction),
          products: arr(r.products),
          attachments: Array.isArray(r.attachments) && r.attachments.length ? (r.attachments as never) : null,
          extra: pickExtra(r, ACTIVITY_KNOWN),
          source: "import",
          createdAt,
        });
        if (legacyId) {
          legacy.set(`activity:${legacyId}`, id);
          newLegacy.push({ entity: "activity", legacyId, targetId: id });
        }
        const at = maxDate(lastAct.get(clientId), createdAt);
        if (at) lastAct.set(clientId, at);
      }
      for (const part of chunks(acts, 300)) await tx.insert(schema.activities).values(part);
      report.activities.created = acts.length;

      // Clients with no lastActivityAt get it from their newest activity.
      for (const [clientId, at] of lastAct) {
        const c = byId.get(clientId);
        if (c && !c.lastActivityAt) {
          await tx.update(schema.clients).set({ lastActivityAt: at }).where(eq(schema.clients.id, clientId));
        }
      }

      // ---- follow-ups ----
      const fups: (typeof schema.followups.$inferInsert)[] = [];
      for (const r of asList(d.followups)) {
        report.followups.inFile++;
        if (isDemo(r)) {
          report.followups.demoSkipped++;
          continue;
        }
        const legacyId = s(r.id);
        if (legacyId && legacy.has(`followup:${legacyId}`)) {
          report.followups.alreadyImported++;
          continue;
        }
        const clientId = legacy.get(`client:${s(r.clientId)}`);
        if (!clientId) {
          report.followups.missingClient++;
          continue;
        }
        const dueDate = toIsoDay(r.dueDate);
        if (!dueDate) {
          report.followups.noDueDate++;
          continue;
        }
        const status = String(r.status ?? "open").toLowerCase();
        const done = ["done", "completed", "closed", "cancelled"].includes(status);
        const id = randomUUID();
        fups.push({
          id,
          clientId,
          activityId: s(r.activityId) ? legacy.get(`activity:${s(r.activityId)}`) ?? null : null,
          dueDate,
          nextAction: s(r.nextAction),
          handledBy: s(r.handledBy),
          status: done ? "done" : "open",
          outcome: s(r.outcome),
          doneAt: done ? parseLooseDate(r.completedAt) ?? parseLooseDate(r.updatedAt) : null,
          extra: pickExtra(r, FOLLOWUP_KNOWN),
          createdAt: parseLooseDate(r.createdAt) ?? new Date(),
        });
        if (legacyId) {
          legacy.set(`followup:${legacyId}`, id);
          newLegacy.push({ entity: "followup", legacyId, targetId: id });
        }
      }
      for (const part of chunks(fups, 300)) await tx.insert(schema.followups).values(part);
      report.followups.created = fups.length;

      // ---- promises (if the backup has them) ----
      const proms: (typeof schema.promises.$inferInsert)[] = [];
      for (const r of asList(d.promises)) {
        report.promises.inFile++;
        if (isDemo(r)) continue;
        const legacyId = s(r.id);
        if (legacyId && legacy.has(`promise:${legacyId}`)) {
          report.promises.alreadyImported++;
          continue;
        }
        const clientId = legacy.get(`client:${s(r.clientId)}`);
        const what = s(r.what) ?? s(r.text) ?? s(r.summary);
        if (!clientId || !what) {
          report.promises.missingClient++;
          continue;
        }
        const id = randomUUID();
        proms.push({
          id,
          clientId,
          what,
          promisedAt: parseLooseDate(r.promisedAt) ?? parseLooseDate(r.createdAt) ?? new Date(),
          dueDate: toIsoDay(r.dueDate),
          done: bool(r.done),
          handledBy: s(r.handledBy),
        });
        if (legacyId) newLegacy.push({ entity: "promise", legacyId, targetId: id });
      }
      for (const part of chunks(proms, 300)) await tx.insert(schema.promises).values(part);
      report.promises.created = proms.length;

      for (const part of chunks(newLegacy, 500)) {
        await tx.insert(schema.legacyIds).values(part).onConflictDoNothing();
      }

      // ---- settings: add the backup's lists to ours ----
      const bs = (d.settings ?? {}) as Rec;
      const aliases: Record<keyof SettingsShape, string[]> = {
        employees: ["employees"],
        brands: ["brands"],
        countries: ["countries"],
        clientTypes: ["clientTypes"],
        categories: ["categories"],
        currencies: ["currencies"],
        units: ["units"],
      };
      const current = new Map((await tx.select().from(schema.settings)).map((r) => [r.key, r.value]));
      for (const key of SETTING_KEYS) {
        const incoming = aliases[key].flatMap((a) => arr(bs[a]));
        if (!incoming.length) continue;
        const have = Array.isArray(current.get(key)) ? (current.get(key) as string[]) : DEFAULT_SETTINGS[key];
        const merged = union(have, incoming);
        if (merged.length !== have.length || !current.has(key)) {
          await tx
            .insert(schema.settings)
            .values({ key, value: merged })
            .onConflictDoUpdate({ target: schema.settings.key, set: { value: merged, updatedAt: new Date() } });
          report.settingsUpdated.push(key);
        }
      }

      if (opts.dryRun) throw new DryRunRollback();
    });
  } catch (e) {
    if (!(e instanceof DryRunRollback)) throw e;
  }
  if (report.warnings.length > 50) {
    const more = report.warnings.length - 50;
    report.warnings = [...report.warnings.slice(0, 50), `…and ${more} more`];
  }
  return report;
}

function chunks<T>(a: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n));
  return out;
}

