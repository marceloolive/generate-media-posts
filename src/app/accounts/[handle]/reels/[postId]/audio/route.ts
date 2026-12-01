import { randomUUID } from "node:crypto";

import { and, eq } from "drizzle-orm";

import { getDb } from "@/db/client";
import { accounts, posts } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { enqueueRender } from "@/lib/jobs/boss";
import { probe } from "@/lib/reels/ffmpeg";
import { MAX_TOTAL_MS } from "@/lib/reels/cues";
import { getMedia, saveMedia, setStage } from "@/lib/reels/pipeline";
import { removeFile, saveFile, storagePath } from "@/lib/storage";

const MAX_BYTES = 50 * 1024 * 1024;
const ALLOWED: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/aac": "aac",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/wave": "wav",
  "audio/ogg": "ogg",
  "audio/webm": "webm",
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(error: string, status = 400) {
  return Response.json({ ok: false, error }, { status });
}

/**
 * Upload of a Reels audio file: the narration (required) or background music
 * (optional). Editors may upload too. The file is checked with ffprobe and
 * stored outside the public folder.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ handle: string; postId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return fail("not_signed_in", 401);
  const { handle, postId } = await params;
  if (!UUID.test(postId)) return fail("invalid", 404);

  const [post] = await getDb()
    .select({ id: posts.id, status: posts.status })
    .from(posts)
    .innerJoin(accounts, eq(accounts.id, posts.accountId))
    .where(and(eq(posts.id, postId), eq(accounts.handle, handle), eq(posts.format, "reels")));
  if (!post) return fail("invalid", 404);
  if (post.status !== "approved") return fail("not_approved");

  const form = await request.formData().catch(() => null);
  const kind = form?.get("kind");
  const file = form?.get("file");
  if ((kind !== "narration" && kind !== "music") || !(file instanceof File)) return fail("invalid");
  if (file.size === 0) return fail("empty");
  if (file.size > MAX_BYTES) return fail("too_large");
  const extension = ALLOWED[file.type];
  if (!extension) return fail("wrong_type");

  const relative = `reels/${postId}/${kind}-${randomUUID().slice(0, 8)}.${extension}`;
  await saveFile(relative, new Uint8Array(await file.arrayBuffer()));
  const info = await probe(storagePath(relative));
  if (!info?.hasAudio) {
    await removeFile(relative);
    return fail("not_audio");
  }
  if (info.durationMs > MAX_TOTAL_MS) {
    await removeFile(relative);
    return fail("too_long");
  }

  await saveMedia({
    postId,
    kind,
    filePath: relative,
    contentType: file.type,
    bytes: file.size,
    durationMs: info.durationMs,
    uploadedBy: user.id,
  });

  if (kind === "narration") {
    // Timing made for another narration no longer fits: start again from the script.
    await getDb().update(posts).set({ reelsCues: null }).where(eq(posts.id, postId));
    await setStage(postId, "audio", "done");
    // The team now checks the timing of the text against the narration.
    await setStage(postId, "captions", "needs_person");
    await setStage(postId, "final_video", "pending");
  } else if (await getMedia(postId, "final_video")) {
    // New music after the final video: render it again with the same timing.
    await enqueueRender(postId, "final");
  }

  return Response.json({ ok: true, durationMs: info.durationMs });
}
