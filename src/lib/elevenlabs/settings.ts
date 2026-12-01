import "server-only";

import { inArray } from "drizzle-orm";

import { getDb } from "@/db/client";
import { appSettings } from "@/db/schema";
import { decrypt, encrypt } from "@/lib/crypto";

import { DEFAULT_VOICE_MODEL, VOICE_MODELS, type VoiceModel } from "./client";

const KEYS = {
  apiKey: "elevenlabs.api_key", // encrypted
  apiKeyLast4: "elevenlabs.api_key_last4",
  model: "elevenlabs.model",
} as const;

async function rows() {
  const found = await getDb()
    .select()
    .from(appSettings)
    .where(inArray(appSettings.key, Object.values(KEYS)));
  return new Map(found.map((r) => [r.key, r.value]));
}

function isModel(value: string | undefined): value is VoiceModel {
  return (VOICE_MODELS as readonly string[]).includes(value ?? "");
}

/** What screens may show. Never includes the key. */
export async function getVoiceSettings() {
  const saved = await rows();
  const fromEnv = process.env.ELEVENLABS_API_KEY;
  const model = saved.get(KEYS.model);
  return {
    source: saved.has(KEYS.apiKey) ? ("settings" as const) : fromEnv ? ("environment" as const) : ("none" as const),
    last4: saved.get(KEYS.apiKeyLast4) ?? (fromEnv ? fromEnv.slice(-4) : null),
    model: isModel(model) ? model : DEFAULT_VOICE_MODEL,
  };
}

/** For the server only: the key to call ElevenLabs with, or null. */
export async function getVoiceKey(): Promise<string | null> {
  const saved = await rows();
  const sealed = saved.get(KEYS.apiKey);
  if (sealed) return decrypt(sealed);
  return process.env.ELEVENLABS_API_KEY ?? null;
}

export async function saveVoiceSettings(opts: { apiKey?: string; model: VoiceModel }) {
  const db = getDb();
  const put = (key: string, value: string) =>
    db
      .insert(appSettings)
      .values({ key, value })
      .onConflictDoUpdate({ target: appSettings.key, set: { value, updatedAt: new Date() } });
  if (opts.apiKey) {
    await put(KEYS.apiKey, encrypt(opts.apiKey));
    await put(KEYS.apiKeyLast4, opts.apiKey.slice(-4));
  }
  await put(KEYS.model, opts.model);
}

export async function removeVoiceKey() {
  await getDb()
    .delete(appSettings)
    .where(inArray(appSettings.key, [KEYS.apiKey, KEYS.apiKeyLast4]));
}
