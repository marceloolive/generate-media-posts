"use server";

import { and, desc, eq } from "drizzle-orm";
import { refresh } from "next/cache";

import { getDb } from "@/db/client";
import { accounts, posts, postVersions } from "@/db/schema";
import { getMessages } from "@/i18n/messages";
import { formatHashtags } from "@/lib/ai/prompt";
import { NotAllowedError, requireRole } from "@/lib/auth/session";

export type FormState = { ok?: boolean; message?: string } | undefined;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LIMITS = { hook: 200, caption: 2200, hashtags: 600, altText: 1000 };

function field(form: FormData, name: keyof typeof LIMITS) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim().slice(0, LIMITS[name]) : "";
}

/**
 * Saves a person's edit of a post waiting for approval as a new version, so the
 * history keeps what the AI wrote and who changed it. Editors may edit too.
 */
export async function editPost(_: FormState, form: FormData): Promise<FormState> {
  const t = getMessages();
  let user;
  try {
    user = await requireRole("admin", "approver", "editor");
  } catch (error) {
    if (error instanceof NotAllowedError) return { message: t.queue.noPermission };
    throw error;
  }

  const handle = form.get("handle");
  const postId = form.get("postId");
  const hook = field(form, "hook");
  const caption = field(form, "caption");
  if (typeof handle !== "string" || typeof postId !== "string" || !UUID.test(postId)) {
    return { message: t.queue.saveFailed };
  }
  if (!hook || !caption) return { message: t.edit.required };

  const saved = await getDb().transaction(async (tx) => {
    const [post] = await tx
      .select({ id: posts.id, status: posts.status })
      .from(posts)
      .innerJoin(accounts, eq(accounts.id, posts.accountId))
      .where(and(eq(posts.id, postId), eq(accounts.handle, handle)))
      .for("update");
    if (!post || post.status !== "waiting") return "not_waiting";

    const [latest] = await tx
      .select()
      .from(postVersions)
      .where(eq(postVersions.postId, post.id))
      .orderBy(desc(postVersions.version))
      .limit(1);
    if (!latest) return "not_waiting";

    const hashtags = formatHashtags(field(form, "hashtags").split(/\s+/));
    const altText = field(form, "altText");
    if (
      hook === latest.hook &&
      caption === latest.caption &&
      hashtags === latest.hashtags &&
      altText === latest.altText
    ) {
      return "unchanged";
    }

    // The carousel cover shows the hook, so it follows the edit.
    const slides = latest.slides?.map((s, i) => (i === 0 ? { ...s, title: hook } : s)) ?? null;
    await tx.insert(postVersions).values({
      postId: post.id,
      version: latest.version + 1,
      hook,
      caption,
      hashtags,
      altText,
      slideCount: latest.slideCount,
      slides,
      script: latest.script,
      editedBy: user.name,
    });
    await tx.update(posts).set({ updatedAt: new Date() }).where(eq(posts.id, post.id));
    return "saved";
  });

  if (saved === "not_waiting") return { message: t.edit.notWaiting };
  if (saved === "unchanged") return { message: t.edit.unchanged };
  refresh();
  return { ok: true, message: t.edit.saved };
}
