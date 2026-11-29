import { and, desc, eq, sql, type SQL } from "drizzle-orm";
import { getDb, schema } from "@/db";
import {
  INTEREST_FOLLOWUP_DAYS,
  INTEREST_TO_STATUS,
  NO_RESPONSE_DAYS,
  OFFER_TYPES,
  RECEIVED,
  SENT,
  STOP_AFTER_MISSES,
  type DeliveryStatus,
} from "./constants";
import { addDays, timeIST, todayIST } from "./dates";

// Business rules shared by Server Actions, the Today screen and scripts.

export type LogActivityInput = {
  clientId: string;
  direction: string;
  channel?: string;
  type?: string;
  summary?: string | null;
  response?: string | null;
  interest?: string | null;
  brands?: string[];
  offer?: string | null;
  currency?: string | null;
  unit?: string | null;
  date?: string; // YYYY-MM-DD, defaults to today (IST)
  time?: string; // HH:MM, defaults to now (IST)
  followupDate?: string | null; // explicit date wins
  autoFollowup?: boolean; // if no date given, use INTEREST_FOLLOWUP_DAYS
  nextAction?: string | null;
  handledBy: string;
  createdBy?: string;
};

export function autoFollowupDate(interest: string | null | undefined, from = todayIST()) {
  const days = interest ? INTEREST_FOLLOWUP_DAYS[interest] : undefined;
  return days ? addDays(from, days) : null;
}

/** Logs an activity and applies the follow-up / status rules. */
export async function logActivity(input: LogActivityInput) {
  const db = getDb();
  const date = input.date || todayIST();
  const interest = input.interest || null;

  const [activity] = await db
    .insert(schema.activities)
    .values({
      clientId: input.clientId,
      date,
      time: input.time || timeIST(),
      direction: input.direction,
      channel: input.channel || "WhatsApp Business",
      type: input.type || "General",
      summary: input.summary || null,
      response: input.response || null,
      interest,
      brands: input.brands ?? [],
      offer: input.offer || null,
      currency: input.currency || null,
      unit: input.unit || null,
      nextAction: input.nextAction || null,
      handledBy: input.handledBy,
      source: "manual",
      createdBy: input.createdBy,
    })
    .returning({ id: schema.activities.id });

  // Client: last activity + status moves forward with the interest.
  const [client] = await db
    .select({ status: schema.clients.status })
    .from(schema.clients)
    .where(eq(schema.clients.id, input.clientId));
  const nextStatus = interest ? INTEREST_TO_STATUS[interest] : undefined;
  const statusUpdate =
    nextStatus && client && !(client.status === "Converted" && nextStatus !== "Converted")
      ? { status: nextStatus }
      : {};
  await db
    .update(schema.clients)
    .set({ lastActivityAt: new Date(), updatedAt: new Date(), ...statusUpdate })
    .where(eq(schema.clients.id, input.clientId));

  let followupDate = input.followupDate || null;
  if (!followupDate && input.autoFollowup) followupDate = autoFollowupDate(interest, date);

  if (interest === "Not Interested") {
    await closeOpenFollowups(input.clientId, "Not interested");
  } else if (followupDate) {
    // A new follow-up replaces any older open one for this client.
    await closeOpenFollowups(input.clientId, "Replaced by a newer follow-up");
    await db.insert(schema.followups).values({
      clientId: input.clientId,
      activityId: activity.id,
      dueDate: followupDate,
      nextAction: input.nextAction || null,
      handledBy: input.handledBy,
      status: "open",
    });
  }
  return { activityId: activity.id, followupDate };
}

export async function closeOpenFollowups(clientId: string, outcome: string) {
  await getDb()
    .update(schema.followups)
    .set({ status: "done", outcome, doneAt: new Date() })
    .where(and(eq(schema.followups.clientId, clientId), eq(schema.followups.status, "open")));
}

/** Marks a broadcast result. Two "Not delivered" in a row stops the client. */
export async function markDelivery(clientId: string, status: DeliveryStatus, markedBy: string) {
  const db = getDb();
  const [c] = await db
    .select({ missCount: schema.clients.missCount, stopped: schema.clients.stopped })
    .from(schema.clients)
    .where(eq(schema.clients.id, clientId));
  if (!c) return null;
  // A second tap on the same status within 6 hours is the same broadcast,
  // so it must not count as another miss.
  const [last] = await db
    .select({ status: schema.deliveryChecks.status, at: schema.deliveryChecks.createdAt })
    .from(schema.deliveryChecks)
    .where(eq(schema.deliveryChecks.clientId, clientId))
    .orderBy(desc(schema.deliveryChecks.createdAt))
    .limit(1);
  if (last && last.status === status && Date.now() - last.at.getTime() < 6 * 3600_000) {
    return { missCount: c.missCount, stopped: c.stopped };
  }
  const missCount = status === "Not delivered" ? c.missCount + 1 : status === "Not checked" ? c.missCount : 0;
  const stopped = status === "Not delivered" ? c.stopped || missCount >= STOP_AFTER_MISSES : c.stopped;
  await db
    .update(schema.clients)
    .set({ deliveryStatus: status, missCount, stopped, updatedAt: new Date() })
    .where(eq(schema.clients.id, clientId));
  await db.insert(schema.deliveryChecks).values({ clientId, status, markedBy });
  return { missCount, stopped };
}

// ---------- Today screen ----------

export type TodayRow = {
  id: string; // row id (follow-up / promise / client id)
  clientId: string;
  name: string;
  company: string | null;
  whatsapp: string | null;
  handledBy: string | null;
  date: string | null;
  detail: string | null;
  stopped?: boolean;
};

function rows<T>(r: unknown): T[] {
  return Array.from(r as Iterable<T>);
}

const offerTypesSql = sql.join(
  OFFER_TYPES.map((t) => sql`${t}`),
  sql`, `,
);

export async function getToday(handledBy: string | null) {
  const db = getDb();
  const today = todayIST();
  const mineClient: SQL = handledBy ? sql`and c.handled_by = ${handledBy}` : sql``;
  const mineFollowup: SQL = handledBy
    ? sql`and coalesce(nullif(f.handled_by, ''), c.handled_by) = ${handledBy}`
    : sql``;
  const minePromise: SQL = handledBy
    ? sql`and coalesce(nullif(p.handled_by, ''), c.handled_by) = ${handledBy}`
    : sql``;

  // One row per client (its oldest due follow-up), so each name shows once.
  const followupsQ = db.execute(sql`
    select * from (
      select distinct on (c.id) f.id, c.id as "clientId", c.name, c.company, c.whatsapp,
             coalesce(nullif(f.handled_by, ''), c.handled_by) as "handledBy",
             f.due_date::text as date, f.next_action as detail
      from followups f join clients c on c.id = f.client_id
      where f.status = 'open' and not c.archived and f.due_date <= ${today}::date ${mineFollowup}
      order by c.id, f.due_date asc
    ) x
    order by x.date asc, x.name asc
    limit 300`);

  const waitingQ = db.execute(sql`
    select c.id, c.id as "clientId", c.name, c.company, c.whatsapp, c.handled_by as "handledBy",
           la.date::text as date, coalesce(nullif(la.response, ''), la.summary) as detail
    from clients c
    join lateral (
      select a.direction, a.date, a.summary, a.response from activities a
      where a.client_id = c.id
      order by a.date desc, a.time desc nulls last, a.created_at desc limit 1
    ) la on true
    where not c.archived and la.direction = ${RECEIVED} ${mineClient}
    order by la.date asc
    limit 150`);

  const promisesQ = db.execute(sql`
    select p.id, c.id as "clientId", c.name, c.company, c.whatsapp,
           coalesce(nullif(p.handled_by, ''), c.handled_by) as "handledBy",
           p.due_date::text as date, p.what as detail
    from promises p join clients c on c.id = p.client_id
    where not p.done and not c.archived ${minePromise}
    order by p.due_date asc nulls last, p.promised_at asc
    limit 150`);

  const noResponseQ = db.execute(sql`
    select c.id, c.id as "clientId", c.name, c.company, c.whatsapp, c.handled_by as "handledBy",
           o.d::text as date, o.t as detail
    from clients c
    join lateral (
      select a.date as d, a.type as t from activities a
      where a.client_id = c.id and a.direction = ${SENT} and a.type in (${offerTypesSql})
      order by a.date desc limit 1
    ) o on true
    left join lateral (
      select max(a.date) as d from activities a
      where a.client_id = c.id and a.direction = ${RECEIVED}
    ) r on true
    where not c.archived and not c.stopped
      and c.status not in ('Not Interested', 'Converted', 'Inactive')
      and o.d <= ${addDays(today, -NO_RESPONSE_DAYS)}::date
      and (r.d is null or r.d < o.d)
      and not exists (select 1 from followups f where f.client_id = c.id and f.status = 'open')
      ${mineClient}
    order by o.d asc
    limit 150`);

  const notDeliveredQ = db.execute(sql`
    select c.id, c.id as "clientId", c.name, c.company, c.whatsapp, c.handled_by as "handledBy",
           null as date, case when c.stopped then 'Stopped' else c.miss_count || ' miss' end as detail,
           c.stopped
    from clients c
    where not c.archived and c.delivery_status = 'Not delivered' ${mineClient}
    order by c.stopped asc, c.updated_at desc
    limit 150`);

  const [fu, waiting, promised, noResponse, notDelivered] = await Promise.all([
    followupsQ,
    waitingQ,
    promisesQ,
    noResponseQ,
    notDeliveredQ,
  ]);
  const fuRows = rows<TodayRow>(fu);
  return {
    today,
    overdue: fuRows.filter((r) => r.date! < today),
    dueToday: fuRows.filter((r) => r.date === today),
    waiting: rows<TodayRow>(waiting),
    promised: rows<TodayRow>(promised),
    noResponse: rows<TodayRow>(noResponse),
    notDelivered: rows<TodayRow>(notDelivered),
  };
}
