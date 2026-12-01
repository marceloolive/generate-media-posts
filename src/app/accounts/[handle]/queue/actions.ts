"use server";

import { and, desc, eq, gt, inArray, isNull } from "drizzle-orm";
import { refresh } from "next/cache";

import { getDb } from "@/db/client";
import { accounts, posts, postVersions, rejectionReasons, reviews } from "@/db/schema";
import { NotAllowedError, requireRole } from "@/lib/auth/session";
import { enqueueGeneration, enqueueRender } from "@/lib/jobs/boss";

export type DecisionResult =
  | { ok: true; reviewIds: string[] }
  | { ok: false; error: "not_allowed" | "invalid" | "failed" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BATCH = 100;
const MAX_NOTE = 500;
/** The interface offers undo for 10 seconds; the server allows a little more for slow connections. */
const UNDO_SECONDS = 20;

function isIdList(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.length <= MAX_BATCH &&
    value.every((v) => typeof v === "string" && UUID.test(v))
  );
}

async function findAccount(handle: unknown) {
  if (typeof handle !== "string") return null;
  const [row] = await getDb()
    .select({ id: accounts.id, isDemo: accounts.isDemo })
    .from(accounts)
    .where(eq(accounts.handle, handle));
  return row ?? null;
}

async function accountId(handle: unknown) {
  return (await findAccount(handle))?.id ?? null;
}

async function guard(run: () => Promise<DecisionResult>): Promise<DecisionResult> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof NotAllowedError) return { ok: false, error: "not_allowed" };
    console.error(error);
    return { ok: false, error: "failed" };
  }
}

/** Approves the latest version of each post that is waiting. */
export async function approvePosts(handle: string, postIds: string[]): Promise<DecisionResult> {
  return guard(async () => {
    const user = await requireRole("admin", "approver");
    const account = await accountId(handle);
    if (!account || !isIdList(postIds)) return { ok: false, error: "invalid" };

    const reviewIds = await getDb().transaction(async (tx) => {
      const waiting = await tx
        .select({ id: posts.id })
        .from(posts)
        .where(
          and(
            inArray(posts.id, postIds),
            eq(posts.accountId, account),
            eq(posts.status, "waiting"),
          ),
        )
        .for("update");
      if (waiting.length === 0) return [];

      const versions = await tx
        .select({ id: postVersions.id, postId: postVersions.postId })
        .from(postVersions)
        .where(inArray(postVersions.postId, waiting.map((p) => p.id)))
        .orderBy(desc(postVersions.version));
      const latest = new Map<string, string>();
      for (const v of versions) if (!latest.has(v.postId)) latest.set(v.postId, v.id);

      const inserted = await tx
        .insert(reviews)
        .values(
          [...latest.values()].map((postVersionId) => ({
            postVersionId,
            decision: "approved" as const,
            authorName: user.name,
            reviewerId: user.id,
          })),
        )
        .returning({ id: reviews.id });

      await tx
        .update(posts)
        .set({ status: "approved", updatedAt: new Date() })
        .where(inArray(posts.id, [...latest.keys()]));
      return inserted.map((r) => r.id);
    });

    // Approved Reels of real accounts start production: the video without audio.
    const reels = await getDb()
      .select({ id: posts.id })
      .from(posts)
      .innerJoin(accounts, eq(accounts.id, posts.accountId))
      .where(
        and(
          inArray(posts.id, postIds),
          eq(posts.status, "approved"),
          eq(posts.format, "reels"),
          eq(accounts.isDemo, false),
        ),
      );
    for (const reel of reels) await enqueueRender(reel.id, "silent");

    refresh();
    return { ok: true, reviewIds };
  });
}

/** Rejects the latest version of a post. A new version will be generated. */
export async function rejectPost(
  handle: string,
  postId: string,
  reasonId: string,
  note: string,
): Promise<DecisionResult> {
  return guard(async () => {
    const user = await requireRole("admin", "approver");
    const found = await findAccount(handle);
    const account = found?.id ?? null;
    const cleanNote = typeof note === "string" ? note.trim() : "";
    if (
      !account ||
      !isIdList([postId]) ||
      !isIdList([reasonId]) ||
      cleanNote.length > MAX_NOTE
    ) {
      return { ok: false, error: "invalid" };
    }

    const reviewIds = await getDb().transaction(async (tx) => {
      const [reason] = await tx
        .select({ id: rejectionReasons.id })
        .from(rejectionReasons)
        .where(and(eq(rejectionReasons.id, reasonId), eq(rejectionReasons.accountId, account)));
      if (!reason) return null;

      const [post] = await tx
        .select({ id: posts.id })
        .from(posts)
        .where(and(eq(posts.id, postId), eq(posts.accountId, account), eq(posts.status, "waiting")))
        .for("update");
      if (!post) return [];

      const [version] = await tx
        .select({ id: postVersions.id })
        .from(postVersions)
        .where(eq(postVersions.postId, post.id))
        .orderBy(desc(postVersions.version))
        .limit(1);
      if (!version) return [];

      const [review] = await tx
        .insert(reviews)
        .values({
          postVersionId: version.id,
          decision: "rejected",
          reasonId: reason.id,
          note: cleanNote || null,
          authorName: user.name,
          reviewerId: user.id,
        })
        .returning({ id: reviews.id });

      await tx
        .update(posts)
        .set({ status: "rejected", updatedAt: new Date() })
        .where(eq(posts.id, post.id));
      return [review.id];
    });

    if (reviewIds === null) return { ok: false, error: "invalid" };
    // Real accounts get a new version from the AI. The delay keeps undo possible.
    if (reviewIds.length > 0 && found && !found.isDemo) {
      await enqueueGeneration([postId], { delaySeconds: UNDO_SECONDS });
    }
    refresh();
    return { ok: true, reviewIds };
  });
}

/**
 * Undoes the person's own recent decisions. The review rows are kept and
 * marked as undone, so the audit record stays complete.
 */
export async function undoReviews(handle: string, reviewIds: string[]): Promise<DecisionResult> {
  return guard(async () => {
    const user = await requireRole("admin", "approver");
    const account = await accountId(handle);
    if (!account || !isIdList(reviewIds)) return { ok: false, error: "invalid" };

    const undone = await getDb().transaction(async (tx) => {
      const since = new Date(Date.now() - UNDO_SECONDS * 1000);
      const rows = await tx
        .select({
          reviewId: reviews.id,
          postId: posts.id,
          postStatus: posts.status,
          versionId: postVersions.id,
          version: postVersions.version,
        })
        .from(reviews)
        .innerJoin(postVersions, eq(postVersions.id, reviews.postVersionId))
        .innerJoin(posts, eq(posts.id, postVersions.postId))
        .where(
          and(
            inArray(reviews.id, reviewIds),
            eq(reviews.reviewerId, user.id),
            isNull(reviews.undoneAt),
            gt(reviews.createdAt, since),
            eq(posts.accountId, account),
          ),
        )
        .for("update");

      const restorable: string[] = [];
      for (const row of rows) {
        const [latest] = await tx
          .select({ version: postVersions.version })
          .from(postVersions)
          .where(eq(postVersions.postId, row.postId))
          .orderBy(desc(postVersions.version))
          .limit(1);
        // Undo only while the decided version is still the current one.
        if (latest?.version === row.version && ["approved", "rejected"].includes(row.postStatus)) {
          restorable.push(row.reviewId);
          await tx
            .update(posts)
            .set({ status: "waiting", updatedAt: new Date() })
            .where(eq(posts.id, row.postId));
        }
      }
      if (restorable.length > 0) {
        await tx
          .update(reviews)
          .set({ undoneAt: new Date() })
          .where(inArray(reviews.id, restorable));
      }
      return restorable;
    });

    refresh();
    return { ok: true, reviewIds: undone };
  });
}
