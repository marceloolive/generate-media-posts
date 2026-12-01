"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";

import { getDb } from "@/db/client";
import { accounts } from "@/db/schema";
import { getMessages } from "@/i18n/messages";
import { testKey } from "@/lib/ai/claude";
import { AI_MODELS, removeApiKey, saveApiKey, saveModel, type AiModel } from "@/lib/ai/settings";
import { NotAllowedError, requireRole } from "@/lib/auth/session";
import { hasEncryptionKey } from "@/lib/crypto";
import { VOICE_MODELS, VoiceError, createVoiceClient, type VoiceModel } from "@/lib/elevenlabs/client";
import { getVoiceKey, removeVoiceKey, saveVoiceSettings } from "@/lib/elevenlabs/settings";
import { deleteConnection } from "@/lib/instagram/connection";
import { saveMetaApp } from "@/lib/instagram/settings";

export type FormState = { ok?: boolean; message?: string } | undefined;

function text(form: FormData, name: string, max = 500) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/** Runs an admin-only action and turns a missing permission into a message. */
async function asAdmin(run: () => Promise<FormState>): Promise<FormState> {
  try {
    await requireRole("admin");
  } catch (error) {
    if (error instanceof NotAllowedError) return { message: getMessages().integrations.adminOnly };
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

export async function saveElevenLabs(_: FormState, form: FormData): Promise<FormState> {
  return asAdmin(async () => {
    const t = getMessages().voice;
    const model = text(form, "model") as VoiceModel;
    if (!VOICE_MODELS.includes(model)) return { message: getMessages().queue.saveFailed };
    const apiKey = text(form, "apiKey", 200);
    if (apiKey) {
      if (!hasEncryptionKey()) return { message: getMessages().ai.noEncryptionKey };
      try {
        await createVoiceClient(apiKey).subscription();
      } catch (error) {
        const code = error instanceof VoiceError ? error.code : "unexpected";
        return { message: t.errors[code] ?? t.errors.unexpected };
      }
    }
    await saveVoiceSettings({ apiKey: apiKey || undefined, model });
    refresh();
    return { ok: true, message: apiKey ? t.saved : t.modelSaved };
  });
}

export async function removeElevenLabsKey(): Promise<FormState> {
  return asAdmin(async () => {
    await removeVoiceKey();
    refresh();
    return { ok: true, message: getMessages().voice.removed };
  });
}

/** Chooses the voice that narrates an account's Reels. The voice must exist for this key. */
export async function saveAccountVoice(_: FormState, form: FormData): Promise<FormState> {
  return asAdmin(async () => {
    const t = getMessages().voice;
    const account = await accountFor(form);
    const voiceId = text(form, "voiceId", 64);
    if (!account || !voiceId) return { message: t.chooseVoice };
    const apiKey = await getVoiceKey();
    if (!apiKey) return { message: t.noKey };

    let voices;
    try {
      voices = await createVoiceClient(apiKey).voices();
    } catch (error) {
      const code = error instanceof VoiceError ? error.code : "unexpected";
      return { message: t.errors[code] ?? t.errors.unexpected };
    }
    const voice = voices.find((v) => v.voiceId === voiceId);
    if (!voice) return { message: t.errors.voice_not_found };

    await getDb()
      .update(accounts)
      .set({ voiceId: voice.voiceId, voiceName: voice.name })
      .where(eq(accounts.id, account.id));
    refresh();
    return { ok: true, message: t.voiceSaved };
  });
}
