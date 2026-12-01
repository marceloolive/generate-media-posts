"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";

import { getDb } from "@/db/client";
import { accounts, posts } from "@/db/schema";
import { NotAllowedError, requireRole } from "@/lib/auth/session";
import { enqueueNarration, enqueueRender } from "@/lib/jobs/boss";
import { getVoiceKey } from "@/lib/elevenlabs/settings";
import { fitCues, type Cue } from "@/lib/reels/cues";
import { getMedia, setStage } from "@/lib/reels/pipeline";

export type ReelsResult =
  | { ok: true }
  | { ok: false; error: "not_allowed" | "invalid" | "no_narration" | "no_voice" | "failed" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_CUES = 60;
const MAX_TEXT = 220;

async function findReel(handle: string, postId: string) {
  if (typeof handle !== "string" || typeof postId !== "string" || !UUID.test(postId)) return null;
  const [post] = await getDb()
    .select({ id: posts.id, status: posts.status, isDemo: accounts.isDemo, voiceId: accounts.voiceId })
    .from(posts)
    .innerJoin(accounts, eq(accounts.id, posts.accountId))
    .where(and(eq(posts.id, postId), eq(accounts.handle, handle), eq(posts.format, "reels")));
  return post ?? null;
}

function cleanCues(value: unknown): Cue[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_CUES) return null;
  const cues: Cue[] = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null) return null;
    const { startMs, endMs, text } = item as Record<string, unknown>;
    if (typeof startMs !== "number" || typeof endMs !== "number" || typeof text !== "string") return null;
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs < 0) return null;
    cues.push({ startMs: Math.round(startMs), endMs: Math.round(endMs), text: text.slice(0, MAX_TEXT) });
  }
  return cues;
}

/** Saves the adjusted timing and text, then renders the final video. Editors may do this too. */
export async function saveCuesAndRender(handle: string, postId: string, rawCues: unknown): Promise<ReelsResult> {
  try {
    await requireRole("admin", "approver", "editor");
    const reel = await findReel(handle, postId);
    const cues = cleanCues(rawCues);
    if (!reel || reel.isDemo || reel.status !== "approved" || !cues) return { ok: false, error: "invalid" };

    const narration = await getMedia(postId, "narration");
    if (!narration) return { ok: false, error: "no_narration" };

    const fitted = fitCues(cues, Math.max(narration.durationMs, cues.at(-1)?.endMs ?? 0));
    await getDb().update(posts).set({ reelsCues: fitted, updatedAt: new Date() }).where(eq(posts.id, postId));
    await setStage(postId, "captions", "done");
    await setStage(postId, "final_video", "working");
    await enqueueRender(postId, "final");
    refresh();
    return { ok: true };
  } catch (error) {
    if (error instanceof NotAllowedError) return { ok: false, error: "not_allowed" };
    console.error(error);
    return { ok: false, error: "failed" };
  }
}

/** Renders the video without audio again, for example after a failed render. */
export async function rerenderSilent(handle: string, postId: string): Promise<ReelsResult> {
  try {
    await requireRole("admin", "approver", "editor");
    const reel = await findReel(handle, postId);
    if (!reel || reel.isDemo || reel.status !== "approved") return { ok: false, error: "invalid" };
    await setStage(postId, "silent_video", "working");
    await enqueueRender(postId, "silent");
    refresh();
    return { ok: true };
  } catch (error) {
    if (error instanceof NotAllowedError) return { ok: false, error: "not_allowed" };
    console.error(error);
    return { ok: false, error: "failed" };
  }
}

/** Asks ElevenLabs for the narration, in the account's voice. Editors may do this too. */
export async function generateNarration(handle: string, postId: string): Promise<ReelsResult> {
  try {
    await requireRole("admin", "approver", "editor");
    const reel = await findReel(handle, postId);
    if (!reel || reel.isDemo || reel.status !== "approved") return { ok: false, error: "invalid" };
    if (!reel.voiceId || !(await getVoiceKey())) return { ok: false, error: "no_voice" };
    await setStage(postId, "audio", "working");
    await enqueueNarration(postId);
    refresh();
    return { ok: true };
  } catch (error) {
    if (error instanceof NotAllowedError) return { ok: false, error: "not_allowed" };
    console.error(error);
    return { ok: false, error: "failed" };
  }
}
