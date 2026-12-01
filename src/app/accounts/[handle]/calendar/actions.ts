"use server";

import { and, asc, count, eq, gte } from "drizzle-orm";
import { refresh } from "next/cache";

import { getDb } from "@/db/client";
import { accounts, contentLines, posts } from "@/db/schema";
import { calendarStart } from "@/demo/generate";
import { getApiKey } from "@/lib/ai/settings";
import { NotAllowedError, requireRole } from "@/lib/auth/session";
import { enqueueGeneration } from "@/lib/jobs/boss";
import { MANUAL_RETRY } from "@/lib/jobs/publish-post";
import { planSlots } from "@/lib/planning";

export type PlanResult =
  | { ok: true; created: number }
  | { ok: false; error: "not_allowed" | "demo" | "no_key" | "invalid" | "failed" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function loadAccount(handle: string) {
  const [account] = await getDb().select().from(accounts).where(eq(accounts.handle, handle));
  return account ?? null;
}

/**
 * Fills every empty slot from now to the end of the 90-day window with a post
 * to generate, and queues the generation.
 */
export async function planCalendar(handle: string): Promise<PlanResult> {
  try {
    await requireRole("admin", "approver");
    const account = typeof handle === "string" ? await loadAccount(handle) : null;
    if (!account) return { ok: false, error: "invalid" };
    if (account.isDemo) return { ok: false, error: "demo" };
    if (!(await getApiKey())) return { ok: false, error: "no_key" };

    const db = getDb();
    const windowStart = calendarStart(new Date());
    const [existing, lines, [{ value: planned }]] = await Promise.all([
      db
        .select({ scheduledAt: posts.scheduledAt })
        .from(posts)
        .where(and(eq(posts.accountId, account.id), gte(posts.scheduledAt, windowStart))),
      db
        .select({ id: contentLines.id })
        .from(contentLines)
        .where(eq(contentLines.accountId, account.id))
        .orderBy(asc(contentLines.name)),
      db.select({ value: count() }).from(posts).where(eq(posts.accountId, account.id)),
    ]);

    const slots = planSlots({
      now: new Date(),
      windowStart,
      taken: new Set(existing.map((p) => p.scheduledAt.getTime())),
      lineCount: lines.length,
      alreadyPlanned: planned,
      times: account.postTimes,
    });
    if (slots.length === 0) return { ok: true, created: 0 };

    const created = await db
      .insert(posts)
      .values(
        slots.map((slot) => ({
          accountId: account.id,
          scheduledAt: slot.scheduledAt,
          format: slot.format,
          contentLineId: slot.lineIndex === null ? null : lines[slot.lineIndex].id,
          status: "generating" as const,
        })),
      )
      .onConflictDoNothing()
      .returning({ id: posts.id });

    await enqueueGeneration(created.map((p) => p.id));
    refresh();
    return { ok: true, created: created.length };
  } catch (error) {
    if (error instanceof NotAllowedError) return { ok: false, error: "not_allowed" };
    console.error(error);
    return { ok: false, error: "failed" };
  }
}

/** Tries again to generate a post whose last attempt failed. */
export async function retryGeneration(handle: string, postId: string): Promise<PlanResult> {
  try {
    await requireRole("admin", "approver");
    const account = typeof handle === "string" ? await loadAccount(handle) : null;
    if (!account || typeof postId !== "string" || !UUID.test(postId)) {
      return { ok: false, error: "invalid" };
    }
    if (account.isDemo) return { ok: false, error: "demo" };

    const [post] = await getDb()
      .update(posts)
      .set({ generationError: null, updatedAt: new Date() })
      .where(and(eq(posts.id, postId), eq(posts.accountId, account.id)))
      .returning({ id: posts.id, status: posts.status });
    if (!post || !["generating", "rejected"].includes(post.status)) {
      return { ok: false, error: "invalid" };
    }

    await enqueueGeneration([post.id]);
    refresh();
    return { ok: true, created: 0 };
  } catch (error) {
    if (error instanceof NotAllowedError) return { ok: false, error: "not_allowed" };
    console.error(error);
    return { ok: false, error: "failed" };
  }
}

/** Clears a publishing error so the scheduler tries again within a minute. */
export async function retryPublish(handle: string, postId: string): Promise<PlanResult> {
  try {
    await requireRole("admin", "approver");
    const account = typeof handle === "string" ? await loadAccount(handle) : null;
    if (!account || typeof postId !== "string" || !UUID.test(postId)) {
      return { ok: false, error: "invalid" };
    }
    if (account.isDemo) return { ok: false, error: "demo" };

    const [post] = await getDb()
      .update(posts)
      .set({
        publishError: null,
        // -1 marks a retry asked for by a person: publish even if the time has passed.
        publishAttempts: MANUAL_RETRY,
        publishStartedAt: null,
        updatedAt: new Date(),
      })
      .where(and(eq(posts.id, postId), eq(posts.accountId, account.id), eq(posts.status, "approved")))
      .returning({ id: posts.id });
    if (!post) return { ok: false, error: "invalid" };
    refresh();
    return { ok: true, created: 0 };
  } catch (error) {
    if (error instanceof NotAllowedError) return { ok: false, error: "not_allowed" };
    console.error(error);
    return { ok: false, error: "failed" };
  }
}
