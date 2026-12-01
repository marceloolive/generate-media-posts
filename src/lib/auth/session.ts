import "server-only";

import { createHash, randomBytes } from "node:crypto";

import { and, count, eq, gt, ne, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

import { getDb } from "@/db/client";
import { sessions, users } from "@/db/schema";

import { SESSION_COOKIE } from "./cookie";

const SESSION_DAYS = 30;

export type Role = (typeof users.$inferSelect)["role"];
export type CurrentUser = { id: string; name: string; email: string; role: Role };

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Secure cookies are the default in production. Set INSECURE_COOKIES=true only
 * when the app is reached over plain http on a private network.
 */
function secureCookies() {
  return process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "true";
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await getDb().insert(sessions).values({ tokenHash: hashToken(token), userId, expiresAt });

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: secureCookies(),
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function deleteSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await getDb().delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  store.delete(SESSION_COOKIE);
}

/** The signed-in person, or null. Read once per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const [row] = await getDb()
    .select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    // The database clock decides expiry, so no current time is read while rendering.
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, sql`now()`)));
  return row ?? null;
});

/** For pages: sends people who are not signed in to the login page. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export class NotAllowedError extends Error {}

/** For server actions: throws when the person may not do this. */
export async function requireRole(...roles: Role[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user || !roles.includes(user.role)) throw new NotAllowedError("Not allowed.");
  return user;
}

export function canDecide(user: CurrentUser) {
  return user.role === "admin" || user.role === "approver";
}

export async function hasAnyUser() {
  await connection();
  const [row] = await getDb().select({ value: count() }).from(users);
  return (row?.value ?? 0) > 0;
}

/** Signs the person out everywhere except this browser, for example after a password change. */
export async function deleteOtherSessions(userId: string) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const keep = token ? hashToken(token) : "";
  await getDb()
    .delete(sessions)
    .where(and(eq(sessions.userId, userId), ne(sessions.tokenHash, keep)));
}
