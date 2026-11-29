"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb, schema } from "@/db";
import { endSession, startSession } from "@/lib/auth";
import { str, type FormState } from "@/lib/form";

// A real hash of a random string, so failed logins take as long as good ones.
const DUMMY_HASH = "$2b$12$7NxJwtXJMYO3g/DI34jUW.Akiy0Ar2YeABWf/r.Old95PDwcBL33y";

export async function login(_prev: FormState, fd: FormData): Promise<FormState> {
  const email = str(fd, "email").toLowerCase();
  const password = str(fd, "password");
  if (!email || !password) return { error: "Enter your email and password." };

  const [u] = await getDb()
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .limit(1);
  const ok = await bcrypt.compare(password, u?.passwordHash ?? DUMMY_HASH);
  if (!u || !ok || !u.active) return { error: "Wrong email or password." };

  await startSession(u.id, u.sessionVersion);
  redirect("/");
}

export async function logout() {
  await endSession();
  redirect("/login");
}
