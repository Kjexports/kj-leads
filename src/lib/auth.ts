import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { createToken, verifyToken } from "./session-token";

export const SESSION_COOKIE = "kjl_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "STAFF";
  employeeName: string | null;
};

export async function startSession(userId: string, sessionVersion: number) {
  const token = createToken({
    uid: userId,
    v: sessionVersion,
    exp: Date.now() + MAX_AGE_SECONDS * 1000,
  });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** The logged-in user, or null. Cached for one request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const payload = verifyToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!payload) return null;
  const [u] = await getDb()
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, payload.uid))
    .limit(1);
  if (!u || !u.active || u.sessionVersion !== payload.v) return null;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role === "ADMIN" ? "ADMIN" : "STAFF",
    employeeName: u.employeeName,
  };
});

/** Use at the top of every page and Server Action. */
export async function requireUser(): Promise<CurrentUser> {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  return u;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const u = await requireUser();
  if (u.role !== "ADMIN") redirect("/");
  return u;
}

/** The name written into handledBy for this user's work. */
export function actorName(u: CurrentUser): string {
  return u.employeeName || u.name;
}
