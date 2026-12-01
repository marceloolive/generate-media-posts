import "server-only";

import { randomUUID } from "node:crypto";

import { and, desc, eq } from "drizzle-orm";

import { getDb } from "@/db/client";
import { accounts, posts, postVersions } from "@/db/schema";
import { probe } from "@/lib/reels/ffmpeg";
import { enqueueRender } from "@/lib/jobs/boss";
import { saveMedia, setStage } from "@/lib/reels/pipeline";
import { fileSize, saveFile, storagePath } from "@/lib/storage";

import { VoiceError, createVoiceClient } from "./client";
import { cuesFromAlignment, narrationText } from "./narration";
import { getVoiceKey, getVoiceSettings } from "./settings";

/**
 * Writes the narration of a Reels with ElevenLabs: reads the script lines in
 * the account's voice, saves the MP3 as the narration, and times the captions
 * from the voice itself, so the team only needs to check them.
 * Throws when a retry may help.
 */
export async function narrateReel(postId: string) {
  const db = getDb();
  const [row] = await db
    .select({ voiceId: accounts.voiceId, isDemo: accounts.isDemo, status: posts.status })
    .from(posts)
    .innerJoin(accounts, eq(accounts.id, posts.accountId))
    .where(and(eq(posts.id, postId), eq(posts.format, "reels")));
  if (!row || row.isDemo || row.status !== "approved") return;

  try {
    const apiKey = await getVoiceKey();
    if (!apiKey) throw new VoiceError("key_rejected", "no key");
    if (!row.voiceId) throw new VoiceError("voice_not_found", "no voice chosen");

    const [version] = await db
      .select({ script: postVersions.script, hook: postVersions.hook })
      .from(postVersions)
      .where(eq(postVersions.postId, postId))
      .orderBy(desc(postVersions.version))
      .limit(1);
    const lines = (version?.script ?? []).map((s) => s.line).filter((l) => l.trim());
    if (lines.length === 0 && version?.hook) lines.push(version.hook);
    if (lines.length === 0) throw new VoiceError("bad_request", "empty script");

    const { model } = await getVoiceSettings();
    const { audio, alignment } = await createVoiceClient(apiKey).speak({
      voiceId: row.voiceId,
      text: narrationText(lines),
      model,
    });

    const relative = `reels/${postId}/narration-el-${randomUUID().slice(0, 8)}.mp3`;
    await saveFile(relative, audio);
    const info = await probe(storagePath(relative));
    if (!info?.hasAudio) throw new VoiceError("unexpected", "audio could not be read");

    await saveMedia({
      postId,
      kind: "narration",
      filePath: relative,
      contentType: "audio/mpeg",
      bytes: await fileSize(relative),
      durationMs: info.durationMs,
    });

    // Captions timed by the voice; when timing is missing, the script's own timing is used.
    const cues = alignment ? cuesFromAlignment(lines, alignment, info.durationMs) : [];
    await db
      .update(posts)
      .set({ reelsCues: cues.length ? cues : null, updatedAt: new Date() })
      .where(eq(posts.id, postId));

    await setStage(postId, "audio", "done");
    if (cues.length) {
      // The captions follow the voice, so the final video can be made without a person.
      // The team can still adjust the captions and render again.
      await setStage(postId, "captions", "done");
      await setStage(postId, "final_video", "working");
      await enqueueRender(postId, "final");
    } else {
      await setStage(postId, "captions", "needs_person");
      await setStage(postId, "final_video", "pending");
    }
  } catch (error) {
    const failure = error instanceof VoiceError ? error : new VoiceError("unexpected");
    console.error(`[narrate-reel] ${postId}: ${failure.message}`);
    await setStage(postId, "audio", "needs_person", `voice_${failure.code}`);
    if (failure.retry) throw failure;
  }
}
