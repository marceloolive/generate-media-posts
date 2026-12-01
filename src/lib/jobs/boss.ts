import "server-only";

import { PgBoss } from "pg-boss";

/**
 * Background jobs, stored in the same PostgreSQL database (pg-boss).
 * Workers start with the server (src/instrumentation.ts).
 */
export const GENERATE_POST = "generate-post";

export type GeneratePostJob = { postId: string };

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
