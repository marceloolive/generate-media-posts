import "server-only";

import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import path from "node:path";

import { and, desc, eq } from "drizzle-orm";

import { getDb } from "@/db/client";
import { accounts, posts, postVersions, reelsMedia, reelsStages } from "@/db/schema";
import { getVoiceKey } from "@/lib/elevenlabs/settings";
import { renderReelFrame } from "@/lib/instagram/render";
import { enqueueNarration } from "@/lib/jobs/boss";
import { ensureDir, fileSize, removeFile, storagePath } from "@/lib/storage";

import { cuesFromScript, fitCues, type Cue } from "./cues";
import { ffmpeg, probe } from "./ffmpeg";

export type Stage = (typeof reelsStages.$inferSelect)["stage"];
export type StageStatus = (typeof reelsStages.$inferSelect)["status"];
export type MediaKind = (typeof reelsMedia.$inferSelect)["kind"];

const FPS = 30;

export async function setStage(postId: string, stage: Stage, status: StageStatus, error: string | null = null) {
  await getDb()
    .insert(reelsStages)
    .values({ postId, stage, status, error })
    .onConflictDoUpdate({
      target: [reelsStages.postId, reelsStages.stage],
      set: { status, error, updatedAt: new Date() },
    });
}

/**
 * Stages for a freshly written script: the script is done (or being written),
 * everything after it starts over, and any old timing is dropped.
 */
export async function resetReelStages(postId: string, script: "working" | "done") {
  await setStage(postId, "script", script);
  for (const stage of ["silent_video", "audio", "captions", "final_video"] as const) {
    await setStage(postId, stage, "pending");
  }
  await getDb().update(posts).set({ reelsCues: null }).where(eq(posts.id, postId));
}

/** Whether ElevenLabs can narrate this post's account: a key and a voice for the account. */
export async function canAutoNarrate(postId: string) {
  const [row] = await getDb()
    .select({ voiceId: accounts.voiceId })
    .from(posts)
    .innerJoin(accounts, eq(accounts.id, posts.accountId))
    .where(eq(posts.id, postId));
  return Boolean(row?.voiceId && (await getVoiceKey()));
}

export async function getMedia(postId: string, kind: MediaKind) {
  const [row] = await getDb()
    .select()
    .from(reelsMedia)
    .where(and(eq(reelsMedia.postId, postId), eq(reelsMedia.kind, kind)));
  return row ?? null;
}

export async function saveMedia(values: {
  postId: string;
  kind: MediaKind;
  filePath: string;
  contentType: string;
  bytes: number;
  durationMs: number;
  uploadedBy?: string | null;
}) {
  const previous = await getMedia(values.postId, values.kind);
  const [row] = await getDb()
    .insert(reelsMedia)
    .values(values)
    .onConflictDoUpdate({
      target: [reelsMedia.postId, reelsMedia.kind],
      set: { ...values, createdAt: new Date() },
    })
    .returning();
  if (previous && previous.filePath !== values.filePath) await removeFile(previous.filePath);
  return row;
}

/** The cues to render: the team's adjusted ones, or the script's own timing. */
export async function cuesFor(postId: string): Promise<Cue[]> {
  const db = getDb();
  const [post] = await db.select({ cues: posts.reelsCues }).from(posts).where(eq(posts.id, postId));
  if (post?.cues?.length) return fitCues(post.cues);
  const [version] = await db
    .select({ script: postVersions.script, hook: postVersions.hook })
    .from(postVersions)
    .where(eq(postVersions.postId, postId))
    .orderBy(desc(postVersions.version))
    .limit(1);
  const narration = await getMedia(postId, "narration");
  const cues = cuesFromScript(version?.script ?? [], narration?.durationMs);
  return cues.length ? cues : fitCues([{ startMs: 0, endMs: 4000, text: version?.hook ?? "" }]);
}

/**
 * Renders the video. "silent" uses the script's timing and has no sound, so the
 * team can record narration over it. "final" uses the adjusted timing and mixes
 * the narration and the optional music.
 * Output: MP4, H.264 4:2:0 with closed GOPs, AAC 48 kHz, moov atom first.
 */
export async function renderReel(postId: string, kind: "silent" | "final") {
  const db = getDb();
  const stage: Stage = kind === "silent" ? "silent_video" : "final_video";
  const [row] = await db
    .select({ handle: accounts.handle, background: accounts.colorBackground, text: accounts.colorText })
    .from(posts)
    .innerJoin(accounts, eq(accounts.id, posts.accountId))
    .where(and(eq(posts.id, postId), eq(posts.format, "reels")));
  if (!row) return;

  await setStage(postId, stage, "working");
  const work = `tmp/${randomUUID()}`;
  const dir = await ensureDir(work);

  try {
    const narration = kind === "final" ? await getMedia(postId, "narration") : null;
    const music = kind === "final" ? await getMedia(postId, "music") : null;
    if (kind === "final" && !narration) throw new Error("no narration");

    let cues = await cuesFor(postId);
    if (narration) cues = fitCues(cues, Math.max(narration.durationMs, cues.at(-1)?.endMs ?? 0));
    const totalSeconds = (cues.at(-1)?.endMs ?? 3000) / 1000;

    // One PNG per line, then the concat demuxer holds each for its duration.
    const palette = { background: row.background, text: row.text };
    const list: string[] = [];
    for (const [i, cue] of cues.entries()) {
      const name = `frame-${i}.png`;
      await writeFile(path.join(dir, name), await renderReelFrame(cue.text, palette, row.handle));
      list.push(`file '${name}'`, `duration ${((cue.endMs - cue.startMs) / 1000).toFixed(3)}`);
    }
    list.push(`file 'frame-${cues.length - 1}.png'`); // the demuxer needs the last file twice
    await writeFile(path.join(dir, "frames.txt"), list.join("\n"));

    const output = `reels/${postId}/${kind}-${randomUUID().slice(0, 8)}.mp4`;
    const outputPath = storagePath(output);
    await ensureDir(path.dirname(output));

    const video = [
      "-f", "concat", "-safe", "0", "-i", path.join(dir, "frames.txt"),
    ];
    const audioInputs: string[] = [];
    if (narration) audioInputs.push("-i", storagePath(narration.filePath));
    if (music) audioInputs.push("-i", storagePath(music.filePath));

    const encode = [
      "-vf", `fps=${FPS},scale=1080:1920,format=yuv420p`,
      "-c:v", "libx264", "-preset", "veryfast", "-profile:v", "high", "-crf", "20",
      "-g", String(FPS * 2), "-keyint_min", String(FPS * 2), "-sc_threshold", "0",
      "-flags", "+cgop", "-maxrate", "20M", "-bufsize", "40M",
      "-movflags", "+faststart", "-t", totalSeconds.toFixed(3),
    ];

    let audio: string[] = ["-an"];
    if (narration && music) {
      audio = [
        "-filter_complex",
        "[1:a]aresample=48000[n];[2:a]volume=0.18,aresample=48000[m];[n][m]amix=inputs=2:duration=longest:normalize=0[a]",
        "-map", "0:v", "-map", "[a]",
        "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2",
      ];
    } else if (narration) {
      audio = ["-map", "0:v", "-map", "1:a", "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2"];
    }

    await ffmpeg([...video, ...audioInputs, ...audio, ...encode, outputPath]);

    const info = await probe(outputPath);
    await saveMedia({
      postId,
      kind: kind === "silent" ? "silent_video" : "final_video",
      filePath: output,
      contentType: "video/mp4",
      bytes: await fileSize(output),
      durationMs: info?.durationMs ?? Math.round(totalSeconds * 1000),
    });
    await setStage(postId, stage, "done");
    if (kind === "silent" && !(await getMedia(postId, "narration"))) {
      // With ElevenLabs set up, the narration follows on its own; otherwise a person uploads it.
      if (await canAutoNarrate(postId)) {
        await setStage(postId, "audio", "working");
        await enqueueNarration(postId);
      } else {
        await setStage(postId, "audio", "needs_person");
      }
    }
  } catch (error) {
    console.error(`[render-reel] ${postId} ${kind}:`, error instanceof Error ? error.message : error);
    await setStage(postId, stage, "pending", "render_failed");
    throw error;
  } finally {
    await removeFile(work);
  }
}
