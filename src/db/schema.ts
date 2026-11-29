import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// All enum-like values are stored as text (validated in src/lib/constants.ts)
// so new values can be added later without a database migration.

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  role: text("role").notNull().default("STAFF"), // ADMIN | STAFF
  // The employee name this user logs work as (matches settings.employees).
  employeeName: text("employee_name"),
  passwordHash: text("password_hash").notNull(),
  active: boolean("active").notNull().default(true),
  // Bumping this logs the user out everywhere.
  sessionVersion: integer("session_version").notNull().default(1),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const clients = pgTable(
  "clients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull().default(""),
    company: text("company"),
    designation: text("designation"),
    country: text("country"),
    city: text("city"),
    website: text("website"),
    clientType: text("client_type"),
    whatsapp: text("whatsapp"), // normalised: +<countrycode><digits>
    phones: text("phones").array().notNull().default(sql`'{}'::text[]`),
    emails: text("emails").array().notNull().default(sql`'{}'::text[]`),
    brands: text("brands").array().notNull().default(sql`'{}'::text[]`),
    productsText: text("products_text"),
    categories: text("categories").array().notNull().default(sql`'{}'::text[]`),
    targetMarket: text("target_market"),
    requirements: text("requirements"),
    status: text("status").notNull().default("New"),
    handledBy: text("handled_by"),
    leadTemperature: text("lead_temperature"),
    priority: text("priority"),
    notes: text("notes"),
    // Where the lead came from: manual, import, whatsapp, tradeindia, gmail ...
    source: text("source"),
    archived: boolean("archived").notNull().default(false),
    needsReview: boolean("needs_review").notNull().default(false),
    deliveryStatus: text("delivery_status").notNull().default("Not checked"),
    missCount: integer("miss_count").notNull().default(0),
    stopped: boolean("stopped").notNull().default(false),
    // Free-form ids from other systems (TradeIndia lead id, Gmail address, ...)
    externalRefs: jsonb("external_refs")
      .$type<Record<string, string>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    // Fields from the old CRM backup we don't use yet (history, sources,
    // review flags ...), kept so nothing is lost on import.
    extra: jsonb("extra").$type<Record<string, unknown>>(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    lastActivityAt: timestamp("last_activity_at", { withTimezone: true }),
  },
  (t) => [
    // One client per WhatsApp number (webhooks look clients up by number).
    uniqueIndex("clients_whatsapp_unique")
      .on(t.whatsapp)
      .where(sql`${t.whatsapp} is not null`),
    index("clients_status_idx").on(t.status),
    index("clients_handled_by_idx").on(t.handledBy),
    index("clients_country_idx").on(t.country),
    index("clients_last_activity_idx").on(t.lastActivityAt),
  ],
);

export const activities = pgTable(
  "activities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    date: date("date", { mode: "string" }).notNull(), // YYYY-MM-DD (IST)
    time: text("time"), // HH:MM (IST)
    direction: text("direction").notNull(), // Sent by us | Received from client
    channel: text("channel").notNull().default("WhatsApp Business"),
    type: text("type").notNull().default("General"),
    brands: text("brands").array().notNull().default(sql`'{}'::text[]`),
    offer: text("offer"),
    currency: text("currency"),
    unit: text("unit"),
    summary: text("summary"),
    response: text("response"),
    interest: text("interest"),
    notes: text("notes"),
    nextAction: text("next_action"),
    products: text("products").array().notNull().default(sql`'{}'::text[]`),
    attachments: jsonb("attachments").$type<{ kind?: string; url?: string; label?: string }[]>(),
    handledBy: text("handled_by"),
    extra: jsonb("extra").$type<Record<string, unknown>>(),
    // For later phases: where the activity came from and its id there
    // (e.g. source "whatsapp" + the 360dialog message id). Unique together,
    // so the same webhook delivered twice is stored once.
    source: text("source"),
    externalId: text("external_id"),
    raw: jsonb("raw"), // original webhook / email payload, if any
    createdBy: uuid("created_by"),
    createdAt: createdAt(),
  },
  (t) => [
    index("activities_client_idx").on(t.clientId, t.date),
    uniqueIndex("activities_source_external_unique")
      .on(t.source, t.externalId)
      .where(sql`${t.externalId} is not null`),
  ],
);

export const followups = pgTable(
  "followups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    activityId: uuid("activity_id").references(() => activities.id, {
      onDelete: "set null",
    }),
    dueDate: date("due_date", { mode: "string" }).notNull(),
    nextAction: text("next_action"),
    handledBy: text("handled_by"),
    status: text("status").notNull().default("open"), // open | done
    outcome: text("outcome"),
    doneAt: timestamp("done_at", { withTimezone: true }),
    extra: jsonb("extra").$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [
    index("followups_open_idx").on(t.status, t.dueDate),
    index("followups_client_idx").on(t.clientId),
  ],
);

export const promises = pgTable(
  "promises",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    what: text("what").notNull(),
    promisedAt: timestamp("promised_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    dueDate: date("due_date", { mode: "string" }),
    done: boolean("done").notNull().default(false),
    doneAt: timestamp("done_at", { withTimezone: true }),
    handledBy: text("handled_by"),
    createdAt: createdAt(),
  },
  (t) => [
    index("promises_open_idx").on(t.done, t.dueDate),
    index("promises_client_idx").on(t.clientId),
  ],
);

// History of broadcast delivery marks (the client row keeps the latest).
export const deliveryChecks = pgTable(
  "delivery_checks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    status: text("status").notNull(), // Delivered | Read | Not delivered
    markedBy: text("marked_by"),
    createdAt: createdAt(),
  },
  (t) => [index("delivery_checks_client_idx").on(t.clientId, t.createdAt)],
);

// Key/value settings: brands, countries, employees, clientTypes ...
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: updatedAt(),
});

export const templates = pgTable("templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  category: text("category"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// Maps ids from the old staff CRM backup to ids here, so re-importing the
// same backup is safe and merged duplicates keep all their old ids.
export const legacyIds = pgTable(
  "legacy_ids",
  {
    entity: text("entity").notNull(), // client | activity | followup | promise
    legacyId: text("legacy_id").notNull(),
    targetId: uuid("target_id").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.entity, t.legacyId] }),
    index("legacy_ids_target_idx").on(t.targetId),
  ],
);

export type User = typeof users.$inferSelect;
export type Client = typeof clients.$inferSelect;
export type NewClient = typeof clients.$inferInsert;
export type Activity = typeof activities.$inferSelect;
export type NewActivity = typeof activities.$inferInsert;
export type Followup = typeof followups.$inferSelect;
export type Promise_ = typeof promises.$inferSelect;
export type Template = typeof templates.$inferSelect;
