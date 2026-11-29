"use server";

import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { SETTING_KEYS, type SettingsShape } from "@/lib/constants";
import { list, str, strOrNull, type FormState } from "@/lib/form";
import { saveSetting } from "@/lib/settings";

const MIN_PASSWORD = 8;

// ---------- Users ----------

export async function createUser(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const email = str(fd, "email").toLowerCase();
  const name = str(fd, "name");
  const password = str(fd, "password");
  const role = str(fd, "role") === "ADMIN" ? "ADMIN" : "STAFF";
  if (!email || !name) return { error: "Name and email are required." };
  if (password.length < MIN_PASSWORD) return { error: `Password must be at least ${MIN_PASSWORD} characters.` };

  const [exists] = await getDb()
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.email, email));
  if (exists) return { error: "A user with that email already exists." };

  await getDb()
    .insert(schema.users)
    .values({
      email,
      name,
      role,
      employeeName: strOrNull(fd, "employeeName") ?? name,
      passwordHash: await bcrypt.hash(password, 12),
    });
  revalidatePath("/admin/users");
  return { ok: true, message: `Added ${name}.` };
}

export async function updateUser(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = str(fd, "id");
  const role = str(fd, "role") === "ADMIN" ? "ADMIN" : "STAFF";
  const active = str(fd, "active") === "on";
  if (id === admin.id && (role !== "ADMIN" || !active)) {
    return { error: "You can't remove your own Admin access." };
  }
  const password = str(fd, "password");
  if (password && password.length < MIN_PASSWORD) {
    return { error: `Password must be at least ${MIN_PASSWORD} characters.` };
  }
  await getDb()
    .update(schema.users)
    .set({
      name: str(fd, "name") || undefined,
      employeeName: strOrNull(fd, "employeeName"),
      role,
      active,
      updatedAt: new Date(),
      ...(password
        ? {
            passwordHash: await bcrypt.hash(password, 12),
            // log the user out of other devices after a password reset
            sessionVersion: sql`${schema.users.sessionVersion} + 1`,
          }
        : {}),
      ...(!active ? { sessionVersion: sql`${schema.users.sessionVersion} + 1` } : {}),
    })
    .where(eq(schema.users.id, id));
  revalidatePath("/admin/users");
  return { ok: true, message: password ? "Saved. Password changed." : "Saved." };
}

// ---------- Settings ----------

export async function saveSettings(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  for (const key of SETTING_KEYS) {
    if (fd.has(key)) await saveSetting(key as keyof SettingsShape, list(fd, key));
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Settings saved." };
}

// ---------- Templates ----------

export async function saveTemplate(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const id = str(fd, "id");
  const title = str(fd, "title");
  const body = str(fd, "body");
  if (!title || !body) return { error: "Title and text are required." };
  const values = {
    title,
    body,
    category: strOrNull(fd, "category"),
    sortOrder: Number(str(fd, "sortOrder")) || 0,
    updatedAt: new Date(),
  };
  if (id) {
    await getDb().update(schema.templates).set(values).where(eq(schema.templates.id, id));
  } else {
    await getDb().insert(schema.templates).values(values);
  }
  revalidatePath("/templates");
  return { ok: true, message: "Template saved." };
}

export async function deleteTemplate(fd: FormData) {
  await requireAdmin();
  await getDb().delete(schema.templates).where(eq(schema.templates.id, str(fd, "id")));
  revalidatePath("/templates");
}
