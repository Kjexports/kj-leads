import "./env";
import bcrypt from "bcryptjs";
import { count, eq } from "drizzle-orm";
import { need } from "./env";
import { closeDb, getDb, schema } from "../src/db";
import { DEFAULT_SETTINGS, SETTING_KEYS } from "../src/lib/constants";
import { DEFAULT_TEMPLATES } from "../src/lib/templates";

// Creates the first Admin from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD,
// default settings and starter templates. Safe to run again: it never
// overwrites an existing user, setting or template.

async function main() {
  need("DATABASE_URL");
  const email = need("SEED_ADMIN_EMAIL").trim().toLowerCase();
  const password = need("SEED_ADMIN_PASSWORD");
  if (password.length < 8) {
    console.error("SEED_ADMIN_PASSWORD must be at least 8 characters.");
    process.exit(1);
  }
  const db = getDb();

  const [existing] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email));
  if (existing) {
    console.log("Admin user already exists, left unchanged.");
  } else {
    await db.insert(schema.users).values({
      email,
      name: process.env.SEED_ADMIN_NAME?.trim() || "Jayesh",
      employeeName: process.env.SEED_ADMIN_NAME?.trim() || "Jayesh",
      role: "ADMIN",
      passwordHash: await bcrypt.hash(password, 12),
    });
    console.log("Admin user created.");
  }

  for (const key of SETTING_KEYS) {
    const r = await db
      .insert(schema.settings)
      .values({ key, value: DEFAULT_SETTINGS[key] })
      .onConflictDoNothing()
      .returning({ key: schema.settings.key });
    if (r.length) console.log(`Setting "${key}" created.`);
  }

  const [{ n }] = await db.select({ n: count() }).from(schema.templates);
  if (n === 0) {
    await db.insert(schema.templates).values(DEFAULT_TEMPLATES.map((t, i) => ({ ...t, sortOrder: (i + 1) * 10 })));
    console.log(`${DEFAULT_TEMPLATES.length} templates added.`);
  } else {
    console.log("Templates already exist, left unchanged.");
  }
}

main()
  .then(() => closeDb())
  .catch(async (e) => {
    console.error("Seed failed:", e instanceof Error ? e.message : "unknown error");
    await closeDb();
    process.exit(1);
  });
