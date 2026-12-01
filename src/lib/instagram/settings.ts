import "server-only";

import { inArray } from "drizzle-orm";

import { getDb } from "@/db/client";
import { appSettings } from "@/db/schema";
import { decrypt, encrypt } from "@/lib/crypto";

const KEYS = {
  appId: "meta.instagram.app_id",
  appSecret: "meta.instagram.app_secret", // encrypted
} as const;

export type MetaApp = { appId: string; appSecret: string };

/**
 * The public address of this installation, such as https://estudio.example.com.
 * Instagram needs it to send people back after login and to download images.
 */
export function appUrl(): string | null {
  const value = process.env.APP_URL?.trim().replace(/\/+$/, "");
  return value ? value : null;
}

export const CALLBACK_PATH = "/auth/instagram/callback";
/** Holds the login state between leaving for Instagram and coming back. */
export const OAUTH_STATE_COOKIE = "estudio_ig_state";
export const DATA_DELETION_PATH = "/api/meta/data-deletion";
export const DEAUTHORIZE_PATH = "/api/meta/deauthorize";

async function rows() {
  const found = await getDb()
    .select()
    .from(appSettings)
    .where(inArray(appSettings.key, Object.values(KEYS)));
  return new Map(found.map((r) => [r.key, r.value]));
}

/** For the server only: the Meta app credentials, from settings or the environment. */
export async function getMetaApp(): Promise<MetaApp | null> {
  const saved = await rows();
  const appId = saved.get(KEYS.appId) ?? process.env.META_APP_ID;
  const sealed = saved.get(KEYS.appSecret);
  const appSecret = sealed ? decrypt(sealed) : process.env.META_APP_SECRET;
  return appId && appSecret ? { appId, appSecret } : null;
}

/** What the settings page may show. Never includes the secret. */
export async function getMetaAppSummary() {
  const saved = await rows();
  return {
    appId: saved.get(KEYS.appId) ?? process.env.META_APP_ID ?? null,
    hasSecret: saved.has(KEYS.appSecret) || Boolean(process.env.META_APP_SECRET),
    source: saved.has(KEYS.appSecret) ? ("settings" as const) : ("environment" as const),
  };
}

export async function saveMetaApp(appId: string, appSecret: string | null) {
  const db = getDb();
  const put = (key: string, value: string) =>
    db
      .insert(appSettings)
      .values({ key, value })
      .onConflictDoUpdate({ target: appSettings.key, set: { value, updatedAt: new Date() } });
  await put(KEYS.appId, appId);
  if (appSecret) await put(KEYS.appSecret, encrypt(appSecret));
}
