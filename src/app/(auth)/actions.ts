"use server";

import { and, count, eq, gt, sql } from "drizzle-orm";
import { redirect } from "next/navigation";

import { getDb } from "@/db/client";
import { loginAttempts, users } from "@/db/schema";
import { getMessages } from "@/i18n/messages";
import {
  MIN_PASSWORD_LENGTH,
  getDummyHash,
  hashPassword,
  verifyPassword,
} from "@/lib/auth/password";
import { createSession, deleteSession } from "@/lib/auth/session";

export type FormState = { error?: string; email?: string; name?: string } | undefined;

const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function field(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const t = getMessages().auth;
  const email = field(form, "email").toLowerCase();
  const password = typeof form.get("password") === "string" ? (form.get("password") as string) : "";
  if (!email || !password) return { error: t.fillBoth, email };

  const db = getDb();
  const since = new Date(Date.now() - LOCK_MINUTES * 60 * 1000);
  const [failures] = await db
    .select({ value: count() })
    .from(loginAttempts)
    .where(
      and(
        eq(loginAttempts.email, email),
        eq(loginAttempts.succeeded, false),
        gt(loginAttempts.createdAt, since),
      ),
    );
  if ((failures?.value ?? 0) >= MAX_FAILURES) return { error: t.tooManyAttempts, email };

  const [user] = await db.select().from(users).where(eq(users.email, email));
  // Compare against a dummy hash when the email is unknown, so timing is the same.
  const ok = await verifyPassword(password, user?.passwordHash ?? (await getDummyHash()));
  await db.insert(loginAttempts).values({ email, succeeded: Boolean(user && ok) });

  if (!user || !ok) return { error: t.wrongCredentials, email };

  await createSession(user.id);
  redirect("/");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}

/** Creates the first admin. Works only while the installation has no users. */
export async function createFirstAdmin(_: FormState, form: FormData): Promise<FormState> {
  const t = getMessages().auth;
  const name = field(form, "name");
  const email = field(form, "email").toLowerCase();
  const password = typeof form.get("password") === "string" ? (form.get("password") as string) : "";

  if (!name) return { error: t.nameRequired, email, name };
  if (!EMAIL_PATTERN.test(email)) return { error: t.invalidEmail, email, name };
  if (password.length < MIN_PASSWORD_LENGTH)
    return { error: t.passwordTooShort(MIN_PASSWORD_LENGTH), email, name };

  const passwordHash = await hashPassword(password);
  const created = await getDb().transaction(async (tx) => {
    // Lock so two people opening setup at the same time cannot both become admin.
    await tx.execute(sql`lock table ${users} in exclusive mode`);
    const [existing] = await tx.select({ value: count() }).from(users);
    if ((existing?.value ?? 0) > 0) return null;
    const [user] = await tx
      .insert(users)
      .values({ name, email, passwordHash, role: "admin" })
      .returning({ id: users.id });
    return user;
  });

  if (!created) redirect("/login");
  await createSession(created.id);
  redirect("/");
}
