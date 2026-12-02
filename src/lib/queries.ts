import "server-only";

import { and, asc, count, desc, eq, gte, inArray, lt } from "drizzle-orm";
import { connection } from "next/server";

import { getDb } from "@/db/client";
import {
  accounts,
  contentLines,
  posts,
  postVersions,
  reelsStages,
  rejectionReasons,
  reviews,
  users,
} from "@/db/schema";
import { CALENDAR_DAYS } from "@/demo/generate";

export type Account = typeof accounts.$inferSelect;
export type PostStatus = (typeof posts.$inferSelect)["status"];
export type PostFormat = (typeof posts.$inferSelect)["format"];

// Every query reads live data, so it runs at request time, never at build time.

/** Real accounts first, so the home page and the switcher open yours before the samples. */
export async function listAccounts() {
  await connection();
  return getDb()
    .select()
    .from(accounts)
    .orderBy(asc(accounts.isDemo), asc(accounts.createdAt), asc(accounts.handle));
}

export async function getAccount(handle: string) {
  await connection();
  const [account] = await getDb().select().from(accounts).where(eq(accounts.handle, handle));
  return account ?? null;
}

export async function countWaiting(accountId: string) {
  await connection();
  const [row] = await getDb()
    .select({ value: count() })
    .from(posts)
    .where(and(eq(posts.accountId, accountId), eq(posts.status, "waiting")));
  return row?.value ?? 0;
}

export async function countPostsByAccount() {
  await connection();
  const rows = await getDb()
    .select({ accountId: posts.accountId, value: count() })
    .from(posts)
    .groupBy(posts.accountId);
  return new Map(rows.map((r) => [r.accountId, r.value]));
}

/** Latest version of each post, keyed by post id. */
async function latestVersions(postIds: string[]) {
  if (postIds.length === 0) return new Map<string, typeof postVersions.$inferSelect>();
  const rows = await getDb()
    .select()
    .from(postVersions)
    .where(inArray(postVersions.postId, postIds))
    .orderBy(asc(postVersions.postId), desc(postVersions.version));
  const map = new Map<string, typeof postVersions.$inferSelect>();
  for (const row of rows) if (!map.has(row.postId)) map.set(row.postId, row);
  return map;
}

/** Posts in the calendar window, oldest first, with their latest hook. */
export async function listCalendarPosts(accountId: string, from: Date) {
  await connection();
  const to = new Date(from);
  to.setDate(to.getDate() + CALENDAR_DAYS);

  const rows = await getDb()
    .select({
      id: posts.id,
      scheduledAt: posts.scheduledAt,
      format: posts.format,
      status: posts.status,
      lineId: posts.contentLineId,
      lineName: contentLines.name,
    })
    .from(posts)
    .leftJoin(contentLines, eq(contentLines.id, posts.contentLineId))
    .where(
      and(eq(posts.accountId, accountId), gte(posts.scheduledAt, from), lt(posts.scheduledAt, to)),
    )
    .orderBy(asc(posts.scheduledAt));

  const versions = await latestVersions(rows.map((r) => r.id));
  return rows.map((r) => ({ ...r, hook: versions.get(r.id)?.hook ?? null }));
}

export type CalendarPost = Awaited<ReturnType<typeof listCalendarPosts>>[number];

export async function listQueue(accountId: string) {
  await connection();
  const rows = await getDb()
    .select({
      id: posts.id,
      scheduledAt: posts.scheduledAt,
      format: posts.format,
      status: posts.status,
    })
    .from(posts)
    .where(and(eq(posts.accountId, accountId), eq(posts.status, "waiting")))
    .orderBy(asc(posts.scheduledAt));
  const versions = await latestVersions(rows.map((r) => r.id));
  return rows.map((r) => ({ ...r, hook: versions.get(r.id)?.hook ?? "" }));
}

export type QueueItem = Awaited<ReturnType<typeof listQueue>>[number];

/** One post with all its versions and their reviews, newest version first. */
export async function getPostDetail(accountId: string, postId: string) {
  await connection();
  const [post] = await getDb()
    .select({
      id: posts.id,
      scheduledAt: posts.scheduledAt,
      format: posts.format,
      status: posts.status,
      lineName: contentLines.name,
      generationError: posts.generationError,
      publishError: posts.publishError,
      publishedAt: posts.publishedAt,
      permalink: posts.permalink,
    })
    .from(posts)
    .leftJoin(contentLines, eq(contentLines.id, posts.contentLineId))
    .where(and(eq(posts.id, postId), eq(posts.accountId, accountId)));
  if (!post) return null;

  const versionRows = await getDb()
    .select()
    .from(postVersions)
    .where(eq(postVersions.postId, post.id))
    .orderBy(desc(postVersions.version));

  const reviewRows = versionRows.length
    ? await getDb()
        .select({
          postVersionId: reviews.postVersionId,
          decision: reviews.decision,
          note: reviews.note,
          authorName: reviews.authorName,
          createdAt: reviews.createdAt,
          undoneAt: reviews.undoneAt,
          reason: rejectionReasons.label,
        })
        .from(reviews)
        .leftJoin(rejectionReasons, eq(rejectionReasons.id, reviews.reasonId))
        .where(
          inArray(
            reviews.postVersionId,
            versionRows.map((v) => v.id),
          ),
        )
        .orderBy(desc(reviews.createdAt))
    : [];

  return {
    ...post,
    versions: versionRows.map((v) => ({
      ...v,
      reviews: reviewRows.filter((r) => r.postVersionId === v.id),
    })),
  };
}

export type PostDetail = NonNullable<Awaited<ReturnType<typeof getPostDetail>>>;

export async function listReels(accountId: string) {
  await connection();
  const rows = await getDb()
    .select({
      id: posts.id,
      scheduledAt: posts.scheduledAt,
      status: posts.status,
      stage: reelsStages.stage,
      stageStatus: reelsStages.status,
    })
    .from(posts)
    // Left join: a Reels without stage rows still shows, as "not started".
    .leftJoin(reelsStages, eq(reelsStages.postId, posts.id))
    .where(
      and(
        eq(posts.accountId, accountId),
        eq(posts.format, "reels"),
        inArray(posts.status, ["waiting", "approved", "rejected", "generating"]),
      ),
    )
    .orderBy(asc(posts.scheduledAt));

  const versions = await latestVersions([...new Set(rows.map((r) => r.id))]);
  const byPost = new Map<
    string,
    {
      id: string;
      scheduledAt: Date;
      hook: string | null;
      stages: Partial<
        Record<NonNullable<(typeof rows)[number]["stage"]>, NonNullable<(typeof rows)[number]["stageStatus"]>>
      >;
    }
  >();
  for (const row of rows) {
    const entry = byPost.get(row.id) ?? {
      id: row.id,
      scheduledAt: row.scheduledAt,
      hook: versions.get(row.id)?.hook ?? null,
      stages: {},
    };
    if (row.stage && row.stageStatus) entry.stages[row.stage] = row.stageStatus;
    byPost.set(row.id, entry);
  }
  return [...byPost.values()];
}

export async function listRejectionReasons(accountId: string) {
  await connection();
  return getDb()
    .select({ id: rejectionReasons.id, label: rejectionReasons.label })
    .from(rejectionReasons)
    .where(eq(rejectionReasons.accountId, accountId))
    .orderBy(asc(rejectionReasons.label));
}

export async function listContentLines(accountId: string) {
  await connection();
  return getDb()
    .select({ id: contentLines.id, name: contentLines.name, description: contentLines.description })
    .from(contentLines)
    .where(eq(contentLines.accountId, accountId))
    .orderBy(asc(contentLines.name));
}

/** Members of the installation. Never includes password hashes. */
export async function listMembers() {
  await connection();
  return getDb()
    .select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(users)
    .orderBy(asc(users.createdAt));
}

/** Status and last error of each production stage of a Reels. */
export async function getReelsStages(postId: string) {
  await connection();
  const rows = await getDb()
    .select({ stage: reelsStages.stage, status: reelsStages.status, error: reelsStages.error })
    .from(reelsStages)
    .where(eq(reelsStages.postId, postId));
  return Object.fromEntries(rows.map((r) => [r.stage, { status: r.status, error: r.error }])) as Partial<
    Record<(typeof rows)[number]["stage"], { status: (typeof rows)[number]["status"]; error: string | null }>
  >;
}
