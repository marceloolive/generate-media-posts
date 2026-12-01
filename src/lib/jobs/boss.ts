import "server-only";

import { PgBoss } from "pg-boss";

/**
 * Background jobs, stored in the same PostgreSQL database (pg-boss).
 * Workers start with the server (src/instrumentation.ts).
 */
export const GENERATE_POST = "generate-post";
export const PUBLISH_POST = "publish-post";
/** Every minute: queues approved posts whose time has come. */
export const PUBLISH_DUE = "publish-due";
/** Every day: refreshes Instagram tokens before they expire. */
export const REFRESH_TOKENS = "refresh-tokens";
/** Renders a Reels video with ffmpeg: "silent" after approval, "final" after the narration. */
export const RENDER_REEL = "render-reel";
/** Writes a Reels narration with ElevenLabs. */
export const NARRATE_REEL = "narrate-reel";

export type GeneratePostJob = { postId: string };
export type PublishPostJob = { postId: string };
export type RenderReelJob = { postId: string; kind: "silent" | "final" };

const globalForBoss = globalThis as unknown as { boss?: Promise<PgBoss> };

export function getBoss(): Promise<PgBoss> {
  globalForBoss.boss ??= (async () => {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set.");
    const boss = new PgBoss(url);
    boss.on("error", (error) => console.error("[jobs]", error));
    await boss.start();
    await boss.createQueue(GENERATE_POST, {
      retryLimit: 3,
      retryDelay: 30,
      retryBackoff: true,
      expireInSeconds: 600,
    });
    // Publishing retries are decided by publish-due, from the post's own error.
    await boss.createQueue(PUBLISH_POST, { retryLimit: 0, expireInSeconds: 900 });
    await boss.createQueue(PUBLISH_DUE, { retryLimit: 0, expireInSeconds: 120 });
    await boss.createQueue(REFRESH_TOKENS, { retryLimit: 2, expireInSeconds: 600 });
    await boss.createQueue(RENDER_REEL, { retryLimit: 2, retryDelay: 30, expireInSeconds: 900 });
    await boss.createQueue(NARRATE_REEL, { retryLimit: 2, retryDelay: 30, retryBackoff: true, expireInSeconds: 300 });
    return boss;
  })();
  return globalForBoss.boss;
}

/**
 * Queues generation for these posts. A post already queued is not queued twice.
 * `delaySeconds` leaves time to undo a rejection before a new version is written.
 */
export async function enqueueGeneration(postIds: string[], { delaySeconds = 0 } = {}) {
  if (postIds.length === 0) return;
  const boss = await getBoss();
  await Promise.all(
    postIds.map((postId) =>
      boss.send(GENERATE_POST, { postId } satisfies GeneratePostJob, {
        singletonKey: postId,
        startAfter: delaySeconds,
      }),
    ),
  );
}

/** Queues a Reels render. A newer request for the same video replaces a waiting one. */
export async function enqueueRender(postId: string, kind: RenderReelJob["kind"]) {
  const boss = await getBoss();
  await boss.send(RENDER_REEL, { postId, kind } satisfies RenderReelJob, {
    singletonKey: `${postId}:${kind}`,
  });
}

/** Queues an ElevenLabs narration for a Reels. */
export async function enqueueNarration(postId: string) {
  const boss = await getBoss();
  await boss.send(NARRATE_REEL, { postId }, { singletonKey: postId });
}
