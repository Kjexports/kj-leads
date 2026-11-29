"use server";

import { and, eq, lte, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, schema } from "@/db";
import { actorName, requireUser } from "@/lib/auth";
import {
  ACTIVITY_TYPES,
  CHANNELS,
  CLIENT_STATUSES,
  DELIVERY_STATUSES,
  DIRECTIONS,
  INTERESTS,
  RECEIVED,
  SENT,
  type DeliveryStatus,
} from "@/lib/constants";
import { closeOpenFollowups, logActivity, markDelivery } from "@/lib/crm";
import { addDays, todayIST } from "@/lib/dates";
import { isoDateOrNull, list, str, strOrNull, type FormState } from "@/lib/form";
import { normalisePhone } from "@/lib/phone";

const oneOf = <T extends readonly string[]>(v: string, opts: T, fallback: T[number]) =>
  (opts as readonly string[]).includes(v) ? v : fallback;

function refresh(clientId?: string) {
  revalidatePath("/");
  revalidatePath("/clients");
  if (clientId) revalidatePath(`/clients/${clientId}`);
}

// ---------- Quick log ----------

export type QuickKind = "sent_offer" | "client_replied" | "asked_price" | "not_interested" | "promised";

export async function quickLog(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const me = actorName(user);
  const clientId = str(fd, "clientId");
  const kind = str(fd, "kind") as QuickKind;
  const summary = str(fd, "summary");
  const followupDate = isoDateOrNull(str(fd, "followupDate"));
  const interestIn = str(fd, "interest");
  const interest = (INTERESTS as readonly string[]).includes(interestIn) ? interestIn : null;
  if (!clientId) return { error: "Missing client." };

  const base = { clientId, summary, handledBy: me, createdBy: user.id, followupDate };
  switch (kind) {
    case "sent_offer":
      await logActivity({ ...base, direction: SENT, type: "Product Offer", interest });
      break;
    case "client_replied":
      await logActivity({ ...base, direction: RECEIVED, type: "General", interest, autoFollowup: true });
      break;
    case "asked_price":
      await logActivity({
        ...base,
        direction: RECEIVED,
        type: "Client Inquiry",
        interest: "Asked for Price",
        autoFollowup: true,
      });
      break;
    case "not_interested":
      await logActivity({ ...base, direction: RECEIVED, type: "General", interest: "Not Interested" });
      break;
    case "promised": {
      if (!summary) return { error: "Write what you promised to send." };
      await getDb().insert(schema.promises).values({
        clientId,
        what: summary,
        dueDate: followupDate ?? addDays(todayIST(), 1),
        handledBy: me,
      });
      await getDb()
        .update(schema.clients)
        .set({ lastActivityAt: new Date(), updatedAt: new Date() })
        .where(eq(schema.clients.id, clientId));
      break;
    }
    default:
      return { error: "Unknown action." };
  }
  refresh(clientId);
  return { ok: true, message: "Saved" };
}

// ---------- Full activity form ----------

export async function addActivity(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const clientId = str(fd, "clientId");
  if (!clientId) return { error: "Missing client." };
  const interest = str(fd, "interest");
  await logActivity({
    clientId,
    date: isoDateOrNull(str(fd, "date")) ?? todayIST(),
    time: /^\d{2}:\d{2}$/.test(str(fd, "time")) ? str(fd, "time") : undefined,
    direction: oneOf(str(fd, "direction"), DIRECTIONS, SENT),
    channel: oneOf(str(fd, "channel"), CHANNELS, "WhatsApp Business"),
    type: oneOf(str(fd, "type"), ACTIVITY_TYPES, "General"),
    brands: list(fd, "brands"),
    offer: strOrNull(fd, "offer"),
    currency: strOrNull(fd, "currency"),
    unit: strOrNull(fd, "unit"),
    summary: strOrNull(fd, "summary"),
    response: strOrNull(fd, "response"),
    interest: (INTERESTS as readonly string[]).includes(interest) ? interest : null,
    followupDate: isoDateOrNull(str(fd, "followupDate")),
    nextAction: strOrNull(fd, "nextAction"),
    autoFollowup: true,
    handledBy: str(fd, "handledBy") || actorName(user),
    createdBy: user.id,
  });
  refresh(clientId);
  return { ok: true, message: "Activity saved" };
}

// ---------- One-tap actions (Today / client page) ----------

export async function completeFollowup(fd: FormData) {
  await requireUser();
  const id = str(fd, "id");
  const outcome = str(fd, "outcome") || "Done";
  const [f] = await getDb()
    .update(schema.followups)
    .set({ status: "done", outcome, doneAt: new Date() })
    .where(eq(schema.followups.id, id))
    .returning({ clientId: schema.followups.clientId });
  // From Today: "Done" also clears this client's other follow-ups already due.
  if (f && str(fd, "allDue") === "1") {
    await getDb()
      .update(schema.followups)
      .set({ status: "done", outcome, doneAt: new Date() })
      .where(
        and(
          eq(schema.followups.clientId, f.clientId),
          eq(schema.followups.status, "open"),
          lte(schema.followups.dueDate, todayIST()),
        ),
      );
  }
  refresh(f?.clientId);
}

export async function snoozeFollowup(fd: FormData) {
  await requireUser();
  const id = str(fd, "id");
  const days = Math.max(1, Math.min(30, Number(str(fd, "days")) || 1));
  const dueDate = addDays(todayIST(), days);
  const [f] = await getDb()
    .update(schema.followups)
    .set({ dueDate })
    .where(eq(schema.followups.id, id))
    .returning({ clientId: schema.followups.clientId });
  if (f && str(fd, "allDue") === "1") {
    await getDb()
      .update(schema.followups)
      .set({ dueDate })
      .where(
        and(
          eq(schema.followups.clientId, f.clientId),
          eq(schema.followups.status, "open"),
          lte(schema.followups.dueDate, todayIST()),
        ),
      );
  }
  refresh(f?.clientId);
}

/** "Promised not sent" -> mark sent, and log it as an activity. */
export async function markPromiseSent(fd: FormData) {
  const user = await requireUser();
  const id = str(fd, "id");
  const [p] = await getDb()
    .update(schema.promises)
    .set({ done: true, doneAt: new Date() })
    .where(eq(schema.promises.id, id))
    .returning();
  if (p) {
    await logActivity({
      clientId: p.clientId,
      direction: SENT,
      type: "General",
      summary: `Sent as promised: ${p.what}`,
      handledBy: actorName(user),
      createdBy: user.id,
    });
  }
  refresh(p?.clientId);
}

/** "No response" -> we nudged them; follow up again in 5 days. */
export async function logNudge(fd: FormData) {
  const user = await requireUser();
  const clientId = str(fd, "clientId");
  await logActivity({
    clientId,
    direction: SENT,
    type: "Follow-up",
    summary: "Follow-up sent (no response to offer)",
    interest: "No Response",
    autoFollowup: true,
    handledBy: actorName(user),
    createdBy: user.id,
  });
  refresh(clientId);
}

export async function setDelivery(fd: FormData) {
  const user = await requireUser();
  const clientId = str(fd, "clientId");
  const status = oneOf(str(fd, "status"), DELIVERY_STATUSES, "Not checked") as DeliveryStatus;
  await markDelivery(clientId, status, actorName(user));
  revalidatePath("/broadcast");
  refresh(clientId);
}

export async function restartClient(fd: FormData) {
  await requireUser();
  const clientId = str(fd, "clientId");
  await getDb()
    .update(schema.clients)
    .set({ stopped: false, missCount: 0, deliveryStatus: "Not checked", updatedAt: new Date() })
    .where(eq(schema.clients.id, clientId));
  revalidatePath("/broadcast");
  refresh(clientId);
}

export async function toggleArchive(fd: FormData) {
  await requireUser();
  const clientId = str(fd, "clientId");
  await getDb()
    .update(schema.clients)
    .set({ archived: sql`not ${schema.clients.archived}`, updatedAt: new Date() })
    .where(eq(schema.clients.id, clientId));
  refresh(clientId);
}

export async function markReviewed(fd: FormData) {
  await requireUser();
  const clientId = str(fd, "clientId");
  await getDb()
    .update(schema.clients)
    .set({ needsReview: false, updatedAt: new Date() })
    .where(eq(schema.clients.id, clientId));
  refresh(clientId);
}

// ---------- Client create / edit ----------

function clientFields(fd: FormData) {
  const country = strOrNull(fd, "country");
  const wa = normalisePhone(str(fd, "whatsapp"), country);
  const phones = list(fd, "phones")
    .map((p) => normalisePhone(p, country)?.value ?? p)
    .filter(Boolean);
  return {
    name: str(fd, "name"),
    company: strOrNull(fd, "company"),
    designation: strOrNull(fd, "designation"),
    country,
    city: strOrNull(fd, "city"),
    website: strOrNull(fd, "website"),
    clientType: strOrNull(fd, "clientType"),
    whatsapp: wa?.value ?? null,
    phones,
    emails: list(fd, "emails").map((e) => e.toLowerCase()),
    brands: list(fd, "brands"),
    productsText: strOrNull(fd, "productsText"),
    targetMarket: strOrNull(fd, "targetMarket"),
    requirements: strOrNull(fd, "requirements"),
    status: oneOf(str(fd, "status"), CLIENT_STATUSES, "New"),
    handledBy: strOrNull(fd, "handledBy"),
    leadTemperature: strOrNull(fd, "leadTemperature"),
    priority: strOrNull(fd, "priority"),
    notes: strOrNull(fd, "notes"),
    source: strOrNull(fd, "source"),
  };
}

async function whatsappTaken(whatsapp: string | null, exceptId?: string) {
  if (!whatsapp) return null;
  const where = exceptId
    ? and(eq(schema.clients.whatsapp, whatsapp), ne(schema.clients.id, exceptId))
    : eq(schema.clients.whatsapp, whatsapp);
  const [c] = await getDb()
    .select({ id: schema.clients.id, name: schema.clients.name })
    .from(schema.clients)
    .where(where)
    .limit(1);
  return c ?? null;
}

export async function saveClient(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = str(fd, "id");
  const data = clientFields(fd);
  if (!data.name && !data.company) return { error: "Enter a name or company." };
  const dup = await whatsappTaken(data.whatsapp, id || undefined);
  if (dup) return { error: `That WhatsApp number already belongs to ${dup.name || "another client"}.` };

  let clientId = id;
  if (id) {
    await getDb()
      .update(schema.clients)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(schema.clients.id, id));
  } else {
    const [c] = await getDb()
      .insert(schema.clients)
      .values({ ...data, handledBy: data.handledBy ?? actorName(user), source: data.source ?? "manual" })
      .returning({ id: schema.clients.id });
    clientId = c.id;
  }
  refresh(clientId);
  redirect(`/clients/${clientId}`);
}

export async function closeFollowupsForClient(fd: FormData) {
  await requireUser();
  const clientId = str(fd, "clientId");
  await closeOpenFollowups(clientId, str(fd, "outcome") || "Closed");
  refresh(clientId);
}
