"use server";

import { eq } from "drizzle-orm";

import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { getMessages } from "@/i18n/messages";
import { MIN_PASSWORD_LENGTH, hashPassword, verifyPassword } from "@/lib/auth/password";
import { deleteOtherSessions, getCurrentUser } from "@/lib/auth/session";

export type FormState = { ok?: boolean; message?: string } | undefined;

function value(form: FormData, name: string) {
  const v = form.get(name);
  return typeof v === "string" ? v : "";
}

/** Changes the signed-in person's password and signs out their other sessions. */
export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const t = getMessages();
  const user = await getCurrentUser();
  if (!user) return { message: t.auth.wrongCredentials };

  const current = value(form, "current");
  const next = value(form, "next");
  if (next.length < MIN_PASSWORD_LENGTH) return { message: t.auth.passwordTooShort(MIN_PASSWORD_LENGTH) };
  if (next !== value(form, "confirm")) return { message: t.me.mismatch };
  if (next === current) return { message: t.me.sameAsCurrent };

  const [row] = await getDb().select({ hash: users.passwordHash }).from(users).where(eq(users.id, user.id));
  if (!row || !(await verifyPassword(current, row.hash))) return { message: t.me.wrongCurrent };

  await getDb().update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, user.id));
  await deleteOtherSessions(user.id);
  return { ok: true, message: t.me.saved };
}
