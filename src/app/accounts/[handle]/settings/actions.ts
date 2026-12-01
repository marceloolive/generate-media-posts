"use server";

import { and, count, eq, ne } from "drizzle-orm";
import { refresh } from "next/cache";

import { getDb } from "@/db/client";
import { userRole, users } from "@/db/schema";
import { getMessages } from "@/i18n/messages";
import { MIN_PASSWORD_LENGTH, hashPassword } from "@/lib/auth/password";
import { NotAllowedError, requireRole, type Role } from "@/lib/auth/session";

export type MemberFormState =
  | { ok?: boolean; message?: string; name?: string; email?: string; role?: Role }
  | undefined;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function isRole(value: string): value is Role {
  return (userRole.enumValues as readonly string[]).includes(value);
}

export async function addMember(_: MemberFormState, form: FormData): Promise<MemberFormState> {
  const t = getMessages();
  try {
    await requireRole("admin");
  } catch (error) {
    if (error instanceof NotAllowedError) return { message: t.members.adminOnly };
    throw error;
  }

  const name = text(form, "name");
  const email = text(form, "email").toLowerCase();
  const role = text(form, "role");
  const password = typeof form.get("password") === "string" ? (form.get("password") as string) : "";
  const keep = { name, email, role: isRole(role) ? role : undefined };

  if (!name) return { ...keep, message: t.auth.nameRequired };
  if (!EMAIL_PATTERN.test(email)) return { ...keep, message: t.auth.invalidEmail };
  if (!isRole(role)) return { ...keep, message: t.queue.saveFailed };
  if (password.length < MIN_PASSWORD_LENGTH)
    return { ...keep, message: t.auth.passwordTooShort(MIN_PASSWORD_LENGTH) };

  const [existing] = await getDb().select({ id: users.id }).from(users).where(eq(users.email, email));
  if (existing) return { ...keep, message: t.members.emailTaken };

  await getDb().insert(users).values({ name, email, role, passwordHash: await hashPassword(password) });
  refresh();
  return { ok: true, message: t.members.added(name) };
}

/** Changes a member's role. The last admin cannot be demoted. */
export async function changeRole(_: MemberFormState, form: FormData): Promise<MemberFormState> {
  const t = getMessages();
  try {
    await requireRole("admin");
  } catch (error) {
    if (error instanceof NotAllowedError) return { message: t.members.adminOnly };
    throw error;
  }

  const userId = text(form, "userId");
  const role = text(form, "role");
  if (!isRole(role) || !userId) return { message: t.queue.saveFailed };

  const result = await getDb().transaction(async (tx) => {
    const [target] = await tx
      .select({ role: users.role })
      .from(users)
      .where(eq(users.id, userId))
      .for("update");
    if (!target) return "missing";
    if (target.role === "admin" && role !== "admin") {
      const [admins] = await tx
        .select({ value: count() })
        .from(users)
        .where(and(eq(users.role, "admin"), ne(users.id, userId)));
      if ((admins?.value ?? 0) === 0) return "last_admin";
    }
    // Roles are read on every request, so the change applies right away.
    await tx.update(users).set({ role }).where(eq(users.id, userId));
    return "ok";
  });

  if (result === "last_admin") return { message: t.members.lastAdmin };
  if (result !== "ok") return { message: t.queue.saveFailed };
  refresh();
  return { ok: true, message: t.members.roleSaved };
}
