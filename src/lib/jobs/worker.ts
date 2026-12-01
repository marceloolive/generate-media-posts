import {
  GENERATE_POST,
  PUBLISH_DUE,
  PUBLISH_POST,
  REFRESH_TOKENS,
  NARRATE_REEL,
  RENDER_REEL,
  getBoss,
  type GeneratePostJob,
  type PublishPostJob,
  type RenderReelJob,
} from "./boss";
import { generatePost } from "./generate-post";
import { duePostIds, publishPost, refreshTokens } from "./publish-post";
import { narrateReel } from "@/lib/elevenlabs/narrate";
import { renderReel } from "@/lib/reels/pipeline";

/** How many posts are written at the same time. Kept low to respect API rate limits. */
const CONCURRENCY = 3;

const globalForWorkers = globalThis as unknown as { workersStarted?: boolean };

export async function startWorkers() {
  if (globalForWorkers.workersStarted) return;
  globalForWorkers.workersStarted = true;

  const boss = await getBoss();
  await boss.work<GeneratePostJob>(
    GENERATE_POST,
    { batchSize: 1, localConcurrency: CONCURRENCY },
    async ([job]) => {
      await generatePost(job.data.postId);
    },
  );

  await boss.work<PublishPostJob>(PUBLISH_POST, { batchSize: 1, localConcurrency: 2 }, async ([job]) => {
    await publishPost(job.data.postId);
  });
  await boss.work(PUBLISH_DUE, async () => {
    for (const postId of await duePostIds()) {
      await boss.send(PUBLISH_POST, { postId } satisfies PublishPostJob, { singletonKey: postId });
    }
  });
  await boss.work(REFRESH_TOKENS, async () => {
    await refreshTokens();
  });
  // Video rendering is CPU-heavy: one at a time.
  await boss.work<RenderReelJob>(RENDER_REEL, { batchSize: 1, localConcurrency: 1 }, async ([job]) => {
    await renderReel(job.data.postId, job.data.kind);
  });
  await boss.work<{ postId: string }>(NARRATE_REEL, { batchSize: 1, localConcurrency: 2 }, async ([job]) => {
    await narrateReel(job.data.postId);
  });
  await boss.schedule(PUBLISH_DUE, "* * * * *");
  await boss.schedule(REFRESH_TOKENS, "17 4 * * *");

  console.log("[jobs] Generation and publishing workers started.");
}
