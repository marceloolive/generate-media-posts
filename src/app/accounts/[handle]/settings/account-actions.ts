"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { getDb } from "@/db/client";
import { accounts, contentLines, rejectionReasons } from "@/db/schema";
import { getMessages } from "@/i18n/messages";
import { testKey } from "@/lib/ai/claude";
import { AI_MODELS, removeApiKey, saveApiKey, saveModel, type AiModel } from "@/lib/ai/settings";
import { NotAllowedError, requireRole } from "@/lib/auth/session";
import { hasEncryptionKey } from "@/lib/crypto";
import { deleteConnection } from "@/lib/instagram/connection";
import { saveMetaApp } from "@/lib/instagram/settings";
import { isPostLanguage } from "@/lib/languages";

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

export async function saveAiSettings(_: FormState, form: FormData): Promise<FormState> {
  return asAdmin(async () => {
    const t = getMessages().ai;
    const model = text(form, "model") as AiModel;
    if (!AI_MODELS.includes(model)) return { message: getMessages().queue.saveFailed };
    const apiKey = text(form, "apiKey", 400);

    if (apiKey) {
      if (!hasEncryptionKey()) return { message: t.noEncryptionKey };
      const problem = await testKey(apiKey, model);
      if (problem) return { message: getMessages().generation.errors[problem] };
      await saveApiKey(apiKey);
    }
    await saveModel(model);
    refresh();
    return { ok: true, message: apiKey ? t.saved : t.modelSaved };
  });
}

export async function removeAiKey(): Promise<FormState> {
  return asAdmin(async () => {
    await removeApiKey();
    refresh();
    return { ok: true, message: getMessages().ai.removed };
  });
}

export async function saveProfile(_: FormState, form: FormData): Promise<FormState> {
  return asAdmin(async () => {
    const account = await accountFor(form);
    if (!account) return { message: getMessages().queue.saveFailed };
    const language = text(form, "language");
    const colorBackground = text(form, "colorBackground", 7);
    const colorText = text(form, "colorText", 7);

    await getDb()
      .update(accounts)
      .set({
        displayName: text(form, "displayName", 80) || account.displayName,
        niche: text(form, "niche"),
        audience: text(form, "audience"),
        tone: text(form, "tone"),
        language: isPostLanguage(language) ? language : account.language,
        colorBackground: COLOR.test(colorBackground) ? colorBackground : account.colorBackground,
        colorText: COLOR.test(colorText) ? colorText : account.colorText,
      })
      .where(eq(accounts.id, account.id));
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

export async function saveMetaAppSettings(_: FormState, form: FormData): Promise<FormState> {
  return asAdmin(async () => {
    const t = getMessages().metaApp;
    const appId = text(form, "appId", 32);
    const appSecret = text(form, "appSecret", 200);
    if (!/^\d{5,32}$/.test(appId)) return { message: t.invalidAppId };
    if (appSecret && !hasEncryptionKey()) return { message: getMessages().ai.noEncryptionKey };
    await saveMetaApp(appId, appSecret || null);
    refresh();
    return { ok: true, message: t.saved };
  });
}

/** Removes the Instagram connection and its token. Posts are kept. */
export async function disconnectInstagram(_: FormState, form: FormData): Promise<FormState> {
  return asAdmin(async () => {
    const account = await accountFor(form);
    if (!account) return { message: getMessages().queue.saveFailed };
    await deleteConnection(account.id);
    refresh();
    return { ok: true, message: getMessages().instagram.disconnected };
  });
}
