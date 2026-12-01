import "server-only";

import { and, desc, eq, gte, inArray, isNull, lt, lte, or, sql } from "drizzle-orm";

import { getDb } from "@/db/client";
import { accounts, instagramConnections, posts, postVersions } from "@/db/schema";
import { getConnection, updateToken } from "@/lib/instagram/connection";
import { InstagramError, createGraph, type Graph } from "@/lib/instagram/graph";
import { signMedia } from "@/lib/instagram/media-token";
import { slidesOf } from "@/lib/instagram/render";
import { appUrl } from "@/lib/instagram/settings";

/** Why publishing failed. The interface turns each code into a message. */
export const PUBLISH_ERRORS = [
  "not_connected",
  "no_app_url",
  "reels_later",
  "missed",
  "quota",
  "token_invalid",
  "rate_limited",
  "media_rejected",
  "unreachable",
  "unexpected",
] as const;
export type PublishErrorCode = (typeof PUBLISH_ERRORS)[number];

/** Errors the scheduler tries again on its own. The others wait for a person. */
const RETRYABLE: PublishErrorCode[] = ["quota", "rate_limited", "unreachable", "unexpected"];
const MAX_ATTEMPTS = 3;
/** publish_attempts value set when a person asks to try again: late posts are published anyway. */
export const MANUAL_RETRY = -1;
/** An approved post whose time passed longer ago than this is not published late. */
const LATE_LIMIT_HOURS = 24;
const CAPTION_LIMIT = 2200;
const LINK_LIFETIME_MS = 2 * 60 * 60 * 1000;

function caption(text: string, hashtags: string) {
  const full = hashtags ? `${text}\n\n${hashtags}` : text;
  return full.slice(0, CAPTION_LIMIT);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Waits until Instagram has processed a container. Images usually take seconds. */
async function waitUntilReady(graph: Graph, containerId: string, token: string) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const { status_code } = await graph.containerStatus(containerId, token);
    if (status_code === "FINISHED" || status_code === "PUBLISHED") return;
    if (status_code === "ERROR" || status_code === "EXPIRED") {
      throw new InstagramError("media_rejected", status_code);
    }
    await sleep(6_000);
  }
  throw new InstagramError("unreachable", "container still processing");
}

async function fail(postId: string, code: PublishErrorCode) {
  await getDb()
    .update(posts)
    .set({
      publishError: code,
      publishStartedAt: null,
      publishAttempts: sql`greatest(${posts.publishAttempts}, 0) + 1`,
      updatedAt: new Date(),
    })
    .where(eq(posts.id, postId));
}

/**
 * Publishes one approved post whose time has come. Safe to call more than once:
 * a post is claimed before publishing, so two workers never publish it twice.
 */
export async function publishPost(postId: string, graph: Graph = createGraph()) {
  const db = getDb();
  const now = new Date();
  const [claimed] = await db
    .update(posts)
    .set({ publishStartedAt: now })
    .where(
      and(
        eq(posts.id, postId),
        eq(posts.status, "approved"),
        isNull(posts.publishedAt),
        lte(posts.scheduledAt, now),
        or(isNull(posts.publishStartedAt), lt(posts.publishStartedAt, new Date(now.getTime() - 15 * 60_000))),
      ),
    )
    .returning();
  if (!claimed) return;

  const [account] = await db.select().from(accounts).where(eq(accounts.id, claimed.accountId));
  if (!account || account.isDemo) {
    await db.update(posts).set({ publishStartedAt: null }).where(eq(posts.id, postId));
    return;
  }
  const manual = claimed.publishAttempts === MANUAL_RETRY;
  if (!manual && claimed.scheduledAt < new Date(now.getTime() - LATE_LIMIT_HOURS * 3_600_000)) {
    return fail(postId, "missed");
  }
  if (claimed.format === "reels") return fail(postId, "reels_later");

  const base = appUrl();
  if (!base) return fail(postId, "no_app_url");
  const connection = await getConnection(account.id);
  if (!connection) return fail(postId, "not_connected");

  const [version] = await db
    .select()
    .from(postVersions)
    .where(eq(postVersions.postId, postId))
    .orderBy(desc(postVersions.version))
    .limit(1);
  if (!version) return fail(postId, "unexpected");

  try {
    const left = await graph.quotaLeft(connection.igUserId, connection.token);
    if (left !== null && left <= 0) return fail(postId, "quota");

    const expiresAt = now.getTime() + LINK_LIFETIME_MS;
    const slides = claimed.format === "carousel" ? slidesOf(version) : slidesOf({ ...version, slides: null });
    const urls = slides.map(
      (_, slide) => `${base}/media/${signMedia({ versionId: version.id, slide, expiresAt })}.jpg`,
    );
    const text = caption(version.caption, version.hashtags);

    let containerId: string;
    if (urls.length === 1) {
      containerId = await graph.createImage(connection.igUserId, connection.token, {
        imageUrl: urls[0],
        caption: text,
        altText: version.altText,
      });
    } else {
      const children: string[] = [];
      for (const [i, imageUrl] of urls.slice(0, 20).entries()) {
        children.push(
          await graph.createImage(connection.igUserId, connection.token, {
            imageUrl,
            carouselItem: true,
            altText: i === 0 ? version.altText : undefined,
          }),
        );
      }
      for (const child of children) await waitUntilReady(graph, child, connection.token);
      containerId = await graph.createCarousel(connection.igUserId, connection.token, {
        children,
        caption: text,
      });
    }

    await waitUntilReady(graph, containerId, connection.token);
    const mediaId = await graph.publish(connection.igUserId, connection.token, containerId);
    const permalink = await graph.permalink(mediaId, connection.token).catch(() => null);

    await db
      .update(posts)
      .set({
        status: "published",
        publishedAt: new Date(),
        igMediaId: mediaId,
        permalink,
        publishError: null,
        publishStartedAt: null,
        updatedAt: new Date(),
      })
      .where(eq(posts.id, postId));
  } catch (error) {
    const code: PublishErrorCode =
      error instanceof InstagramError ? error.code : "unexpected";
    console.error(`[publish-post] ${postId}: ${error instanceof Error ? error.message : error}`);
    await fail(postId, code);
  }
}

/** Approved posts that are due, or due for another try. */
export async function duePostIds() {
  const now = new Date();
  const rows = await getDb()
    .select({ id: posts.id })
    .from(posts)
    .innerJoin(accounts, eq(accounts.id, posts.accountId))
    .where(
      and(
        eq(posts.status, "approved"),
        eq(accounts.isDemo, false),
        isNull(posts.publishedAt),
        lte(posts.scheduledAt, now),
        lt(posts.publishAttempts, MAX_ATTEMPTS),
        or(
          isNull(posts.publishError),
          and(
            inArray(posts.publishError, RETRYABLE),
            // Wait 10 minutes between tries.
            lt(posts.updatedAt, new Date(now.getTime() - 10 * 60_000)),
          ),
        ),
      ),
    );
  return rows.map((r) => r.id);
}

/** Refreshes long-lived tokens that expire within 20 days and are at least a day old. */
export async function refreshTokens(graph: Graph = createGraph()) {
  const now = Date.now();
  const due = await getDb()
    .select({ accountId: instagramConnections.accountId })
    .from(instagramConnections)
    .where(
      and(
        lt(instagramConnections.tokenExpiresAt, new Date(now + 20 * 86_400_000)),
        gte(instagramConnections.tokenExpiresAt, new Date(now)),
        lt(instagramConnections.refreshedAt, new Date(now - 86_400_000)),
      ),
    );
  for (const { accountId } of due) {
    const connection = await getConnection(accountId);
    if (!connection) continue;
    try {
      const fresh = await graph.refresh(connection.token);
      await updateToken(accountId, fresh.accessToken, fresh.expiresAt);
    } catch (error) {
      console.error(`[refresh-tokens] ${accountId}: ${error instanceof Error ? error.message : error}`);
    }
  }
}
