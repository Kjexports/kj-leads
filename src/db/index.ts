import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// DATABASE_URL is read from the environment only. Never log it.
// On Neon, use the *pooled* connection string (host contains "-pooler").

type Db = ReturnType<typeof drizzle<typeof schema>>;

const globalForDb = globalThis as unknown as { kjDb?: Db; kjSql?: postgres.Sql };

function create(): Db {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set (add it to .env.local or Vercel).");
  const client = postgres(url, {
    max: 3,
    idle_timeout: 20,
    connect_timeout: 15,
    prepare: false, // required for Neon's pooled (pgbouncer) connections
  });
  globalForDb.kjSql = client;
  return drizzle(client, { schema });
}

export function getDb(): Db {
  if (!globalForDb.kjDb) globalForDb.kjDb = create();
  return globalForDb.kjDb;
}

/** Close the connection (scripts only). */
export async function closeDb() {
  await globalForDb.kjSql?.end({ timeout: 5 });
  globalForDb.kjDb = undefined;
  globalForDb.kjSql = undefined;
}

export { schema };
