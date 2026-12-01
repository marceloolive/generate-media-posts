import "server-only";

import { eq, inArray } from "drizzle-orm";

import { getDb } from "@/db/client";
import { appSettings } from "@/db/schema";
import { decrypt, encrypt } from "@/lib/crypto";

/** Models offered in settings. Claude Opus 5.5 is the default. */
export const AI_MODELS = ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"] as const;
export type AiModel = (typeof AI_MODELS)[number];
export const DEFAULT_MODEL: AiModel = "claude-opus-5-5";

const KEYS = {
  apiKey: "ai.anthropic.api_key", // encrypted
  apiKeyLast4: "ai.anthropic.api_key_last4",
  model: "ai.anthropic.model",
} as const;

export type AiSettings = {
  /** Where the key comes from: saved in settings, the ANTHROPIC_API_KEY variable, or nowhere. */
  source: "settings" | "environment" | "none";
  last4: string | null;
  model: AiModel;
};

function isModel(value: string | undefined): value is AiModel {
  return (AI_MODELS as readonly string[]).includes(value ?? "");
}

async function readRows() {
  const rows = await getDb()
    .select()
    .from(appSettings)
    .where(inArray(appSettings.key, Object.values(KEYS)));
  return new Map(rows.map((r) => [r.key, r.value]));
}

/** What the settings page may show. Never includes the key itself. */
export async function getAiSettings(): Promise<AiSettings> {
  const rows = await readRows();
  const model = rows.get(KEYS.model);
  const fromEnv = process.env.ANTHROPIC_API_KEY;
  return {
    source: rows.has(KEYS.apiKey) ? "settings" : fromEnv ? "environment" : "none",
    last4: rows.get(KEYS.apiKeyLast4) ?? (fromEnv ? fromEnv.slice(-4) : null),
    model: isModel(model) ? model : DEFAULT_MODEL,
  };
}

/** For the server only: the key to call the API with, or null. */
export async function getApiKey(): Promise<string | null> {
  const rows = await readRows();
  const sealed = rows.get(KEYS.apiKey);
  if (sealed) return decrypt(sealed);
  return process.env.ANTHROPIC_API_KEY ?? null;
}

async function put(key: string, value: string) {
  await getDb()
    .insert(appSettings)
    .values({ key, value })
    .onConflictDoUpdate({ target: appSettings.key, set: { value, updatedAt: new Date() } });
}

export async function saveApiKey(apiKey: string) {
  await put(KEYS.apiKey, encrypt(apiKey));
  await put(KEYS.apiKeyLast4, apiKey.slice(-4));
}

export async function removeApiKey() {
  await getDb()
    .delete(appSettings)
    .where(inArray(appSettings.key, [KEYS.apiKey, KEYS.apiKeyLast4]));
}

export async function saveModel(model: AiModel) {
  await put(KEYS.model, model);
}

export async function clearSetting(key: keyof typeof KEYS) {
  await getDb().delete(appSettings).where(eq(appSettings.key, KEYS[key]));
}
