import { GENERATE_POST, getBoss, type GeneratePostJob } from "./boss";
import { generatePost } from "./generate-post";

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
  console.log("[jobs] Generation worker started.");
}
