"use server";

import { and, count, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { getDb } from "@/db/client";
import { accounts, contentLines, rejectionReasons } from "@/db/schema";
import { getMessages } from "@/i18n/messages";
import { NotAllowedError, requireRole } from "@/lib/auth/session";
import { isPostLanguage } from "@/lib/languages";
import { parsePostTimes } from "@/lib/post-times";

export type FormState = { ok?: boolean; message?: string } | undefined;

const COLOR = /^#[0-9a-f]{6}$/i;
const HANDLE = /^[a-z0-9._]{1,30}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_TEXT = 500;

function text(form: FormData, name: string, max = MAX_TEXT) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/** Runs an admin-only action and turns a missing permission into a message. */
async function asAdmin(run: () => Promise<FormState>): Promise<FormState> {
  try {
    await requireRole("admin");
  } catch (error) {
    if (error instanceof NotAllowedError) return { message: getMessages().members.adminOnly };
    throw error;
  }
  return run();
}

async function accountFor(form: FormData) {
  const handle = text(form, "handle", 30);
  const [account] = await getDb().select().from(accounts).where(eq(accounts.handle, handle));
  return account ?? null;
}

/** Saves the fields the form carries; the profile is split across tabs, each with its own form. */
export async function saveProfile(_: FormState, form: FormData): Promise<FormState> {
  return asAdmin(async () => {
    const account = await accountFor(form);
    if (!account) return { message: getMessages().queue.saveFailed };
    const changes: Partial<typeof accounts.$inferInsert> = {};

    if (form.has("displayName")) changes.displayName = text(form, "displayName", 80) || account.displayName;
    if (form.has("niche")) changes.niche = text(form, "niche");
    if (form.has("audience")) changes.audience = text(form, "audience");
    if (form.has("tone")) changes.tone = text(form, "tone");
    if (form.has("language")) {
      const language = text(form, "language");
      if (isPostLanguage(language)) changes.language = language;
    }
    if (form.has("colorBackground")) {
      const value = text(form, "colorBackground", 7);
      if (COLOR.test(value)) changes.colorBackground = value;
    }
    if (form.has("colorText")) {
      const value = text(form, "colorText", 7);
      if (COLOR.test(value)) changes.colorText = value;
    }
    if (form.has("postTimes")) {
      const postTimes = parsePostTimes(text(form, "postTimes", 60));
      if (!postTimes) return { message: getMessages().profile.invalidTimes };
      changes.postTimes = postTimes;
    }

    if (Object.keys(changes).length > 0) {
      await getDb().update(accounts).set(changes).where(eq(accounts.id, account.id));
    }
    refresh();
    return { ok: true, message: getMessages().profile.saved };
  });
}

export async function addContentLine(_: FormState, form: FormData): Promise<FormState> {
  return asAdmin(async () => {
    const t = getMessages().profile;
    const account = await accountFor(form);
    const name = text(form, "name", 60);
    if (!account || !name) return { message: getMessages().queue.saveFailed };

    const inserted = await getDb()
      .insert(contentLines)
      .values({ accountId: account.id, name, description: text(form, "description") })
      .onConflictDoNothing()
      .returning({ id: contentLines.id });
    if (inserted.length === 0) return { message: t.lineExists };
    refresh();
    return { ok: true, message: t.lineAdded };
  });
}

/** Removes a line. Its posts keep existing, without a line. */
export async function removeContentLine(_: FormState, form: FormData): Promise<FormState> {
  return asAdmin(async () => {
    const account = await accountFor(form);
    const lineId = text(form, "lineId", 36);
    if (!account || !UUID.test(lineId)) return { message: getMessages().queue.saveFailed };
    await getDb()
      .delete(contentLines)
      .where(and(eq(contentLines.id, lineId), eq(contentLines.accountId, account.id)));
    refresh();
    return { ok: true };
  });
}

export async function createAccount(_: FormState, form: FormData): Promise<FormState> {
  const result = await asAdmin(async () => {
    const t = getMessages();
    const handle = text(form, "newHandle", 31).replace(/^@/, "").toLowerCase();
    const displayName = text(form, "displayName", 80) || handle;
    if (!HANDLE.test(handle)) return { message: t.newAccount.invalidHandle };

    const created = await getDb().transaction(async (tx) => {
      const [account] = await tx
        .insert(accounts)
        .values({ handle, displayName, isDemo: false })
        .onConflictDoNothing()
        .returning({ id: accounts.id });
      if (!account) return null;
      await tx
        .insert(rejectionReasons)
        .values(t.defaultRejectionReasons.map((label) => ({ accountId: account.id, label })));
      return account;
    });
    if (!created) return { message: t.newAccount.handleTaken };
    return { ok: true, message: handle };
  });

  if (result?.ok && result.message) redirect(`/accounts/${result.message}/settings`);
  return result;
}


export async function addRejectionReason(_: FormState, form: FormData): Promise<FormState> {
  return asAdmin(async () => {
    const t = getMessages().reasons;
    const account = await accountFor(form);
    const label = text(form, "label", 40);
    if (!account || !label) return { message: getMessages().queue.saveFailed };
    const inserted = await getDb()
      .insert(rejectionReasons)
      .values({ accountId: account.id, label })
      .onConflictDoNothing()
      .returning({ id: rejectionReasons.id });
    if (inserted.length === 0) return { message: t.exists };
    refresh();
    return { ok: true, message: t.added };
  });
}

/** Removes a reason. Past reviews keep their note; at least one reason always stays. */
export async function removeRejectionReason(_: FormState, form: FormData): Promise<FormState> {
  return asAdmin(async () => {
    const t = getMessages().reasons;
    const account = await accountFor(form);
    const reasonId = text(form, "reasonId", 36);
    if (!account || !UUID.test(reasonId)) return { message: getMessages().queue.saveFailed };
    const [{ value }] = await getDb()
      .select({ value: count() })
      .from(rejectionReasons)
      .where(eq(rejectionReasons.accountId, account.id));
    if (value <= 1) return { message: t.keepOne };
    await getDb()
      .delete(rejectionReasons)
      .where(and(eq(rejectionReasons.id, reasonId), eq(rejectionReasons.accountId, account.id)));
    refresh();
    return { ok: true };
  });
}
