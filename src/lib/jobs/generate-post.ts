import "server-only";

import { and, desc, eq, inArray, isNull, ne } from "drizzle-orm";

import { getDb } from "@/db/client";
import {
  accounts,
  contentLines,
  posts,
  postVersions,
  rejectionReasons,
  reviews,
} from "@/db/schema";
import { GenerationError, generateDraft } from "@/lib/ai/claude";
import { formatHashtags, type PostRequest } from "@/lib/ai/prompt";
import { resetReelStages } from "@/lib/reels/pipeline";

const RECENT_HOOKS = 12;

/**
 * Writes a new version of one post with Claude.
 * Runs for posts that are generating (first version) or rejected (new version).
 * Throws when a retry may help; pg-boss then tries again later.
 */
export async function generatePost(postId: string) {
  const db = getDb();
  const [post] = await db.select().from(posts).where(eq(posts.id, postId));
  if (!post || !["generating", "rejected"].includes(post.status)) return;

  const [account] = await db.select().from(accounts).where(eq(accounts.id, post.accountId));
  // Demo accounts never call the AI; demo mode simulates new versions instead.
  if (!account || account.isDemo) return;

  await db
    .update(posts)
    .set({ status: "generating", updatedAt: new Date() })
    .where(eq(posts.id, post.id));
  if (post.format === "reels") await resetReelStages(post.id, "working");

  const [lines, [latest], recent] = await Promise.all([
    db.select().from(contentLines).where(eq(contentLines.accountId, account.id)),
    db
      .select()
      .from(postVersions)
      .where(eq(postVersions.postId, post.id))
      .orderBy(desc(postVersions.version))
      .limit(1),
    db
      .select({ hook: postVersions.hook })
      .from(postVersions)
      .innerJoin(posts, eq(posts.id, postVersions.postId))
      .where(and(eq(posts.accountId, account.id), ne(posts.id, post.id)))
      .orderBy(desc(postVersions.createdAt))
      .limit(RECENT_HOOKS),
  ]);

  let rejected: PostRequest["rejected"];
  if (latest) {
    const [review] = await db
      .select({ note: reviews.note, reason: rejectionReasons.label })
      .from(reviews)
      .leftJoin(rejectionReasons, eq(rejectionReasons.id, reviews.reasonId))
      .where(
        and(
          eq(reviews.postVersionId, latest.id),
          eq(reviews.decision, "rejected"),
          isNull(reviews.undoneAt),
        ),
      )
      .orderBy(desc(reviews.createdAt))
      .limit(1);
    if (review) {
      rejected = {
        hook: latest.hook,
        caption: latest.caption,
        reason: review.reason,
        note: review.note,
      };
    }
  }

  const line = lines.find((l) => l.id === post.contentLineId) ?? null;
  try {
    const { draft } = await generateDraft(
      {
        displayName: account.displayName,
        handle: account.handle,
        niche: account.niche,
        audience: account.audience,
        tone: account.tone,
        language: account.language,
        contentLines: lines.map((l) => ({ name: l.name, description: l.description })),
      },
      {
        scheduledAt: post.scheduledAt,
        format: post.format,
        contentLine: line && { name: line.name, description: line.description },
        recentHooks: recent.map((r) => r.hook),
        rejected,
      },
    );

    await db.transaction(async (tx) => {
      const [current] = await tx
        .select({ status: posts.status })
        .from(posts)
        .where(eq(posts.id, post.id))
        .for("update");
      if (current?.status !== "generating") return;

      const [last] = await tx
        .select({ version: postVersions.version })
        .from(postVersions)
        .where(eq(postVersions.postId, post.id))
        .orderBy(desc(postVersions.version))
        .limit(1);
      const next = (last?.version ?? 0) + 1;

      await tx.insert(postVersions).values({
        postId: post.id,
        version: next,
        hook: draft.hook.trim(),
        caption: draft.caption.trim(),
        hashtags: formatHashtags(draft.hashtags),
        altText: draft.alt_text.trim(),
        slideCount: post.format === "carousel" ? draft.slides.length : 1,
        slides: post.format === "carousel" ? draft.slides : null,
        script: post.format === "reels" ? draft.script : null,
      });
      await tx
        .update(posts)
        .set({ status: "waiting", generationError: null, updatedAt: new Date() })
        .where(eq(posts.id, post.id));
    });
    if (post.format === "reels") await resetReelStages(post.id, "done");
  } catch (error) {
    const failure = error instanceof GenerationError ? error : new GenerationError("unexpected");
    await db
      .update(posts)
      .set({ generationError: failure.code, updatedAt: new Date() })
      .where(eq(posts.id, post.id));
    if (failure.retry) throw failure;
    console.error(`[generate-post] ${post.id}: ${failure.message}`);
  }
}

/** Posts of an account still waiting for a first or new version. */
export async function pendingPostIds(accountId: string) {
  const rows = await getDb()
    .select({ id: posts.id })
    .from(posts)
    .where(and(eq(posts.accountId, accountId), inArray(posts.status, ["generating", "rejected"])));
  return rows.map((r) => r.id);
}
