import "server-only";

import { and, desc, eq, inArray, lt } from "drizzle-orm";

import { getDb } from "@/db/client";
import { posts, postVersions } from "@/db/schema";
import { demoAccounts } from "@/demo/content";
import { makeVersion } from "@/demo/generate";

import type { Account } from "./queries";

/** How long a rejected demo post waits before its "new version" appears. Longer than the undo window. */
export const DEMO_REGENERATION_SECONDS = 15;

/**
 * Demo mode only: stands in for AI generation, which arrives in a later step.
 * Rejected posts of sample accounts get a new version with another sample hook
 * and go back to the queue. Real accounts are never touched.
 */
export async function regenerateDueDemoPosts(account: Account) {
  if (!account.isDemo) return;
  const content = demoAccounts.find((a) => a.handle === account.handle);
  if (!content) return;

  const db = getDb();
  const cutoff = new Date(Date.now() - DEMO_REGENERATION_SECONDS * 1000);
  const due = await db
    .select({ id: posts.id, format: posts.format })
    .from(posts)
    .where(
      and(eq(posts.accountId, account.id), eq(posts.status, "rejected"), lt(posts.updatedAt, cutoff)),
    );
  if (due.length === 0) return;

  const versions = await db
    .select({ postId: postVersions.postId, version: postVersions.version, hook: postVersions.hook })
    .from(postVersions)
    .where(inArray(postVersions.postId, due.map((p) => p.id)))
    .orderBy(desc(postVersions.version));

  for (const post of due) {
    const latest = versions.find((v) => v.postId === post.id);
    const next = (latest?.version ?? 0) + 1;
    const candidates = content.hooks.filter((h) => h !== latest?.hook);
    const seed = [...post.id].reduce((sum, c) => sum + c.charCodeAt(0), 0) + next * 3;
    const version = makeVersion(candidates[seed % candidates.length], next, post.format, seed);

    await db.transaction(async (tx) => {
      // Only if nobody changed the post in the meantime.
      const [locked] = await tx
        .select({ status: posts.status })
        .from(posts)
        .where(eq(posts.id, post.id))
        .for("update");
      if (locked?.status !== "rejected") return;
      await tx.insert(postVersions).values({
        postId: post.id,
        version: version.version,
        hook: version.hook,
        caption: version.caption,
        hashtags: version.hashtags,
        altText: version.altText,
        slideCount: version.slideCount,
        slides: version.slides,
        script: version.script,
      });
      await tx
        .update(posts)
        .set({ status: "waiting", updatedAt: new Date() })
        .where(eq(posts.id, post.id));
    });
  }
}
