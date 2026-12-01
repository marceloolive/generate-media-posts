import { eq } from "drizzle-orm";
import { connection } from "next/server";

import { getDb } from "@/db/client";
import { accounts, posts, postVersions } from "@/db/schema";
import { verifyMedia } from "@/lib/instagram/media-token";
import { renderSlide, slidesOf } from "@/lib/instagram/render";

/**
 * Serves one post image as JPEG. Public, because Instagram downloads it while
 * publishing, but only for a signed link that has not expired.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const ref = verifyMedia(token.replace(/\.jpg$/, ""));
  if (!ref) return new Response("Not found", { status: 404 });

  const [row] = await getDb()
    .select({
      hook: postVersions.hook,
      slides: postVersions.slides,
      background: accounts.colorBackground,
      text: accounts.colorText,
    })
    .from(postVersions)
    .innerJoin(posts, eq(posts.id, postVersions.postId))
    .innerJoin(accounts, eq(accounts.id, posts.accountId))
    .where(eq(postVersions.id, ref.versionId));
  if (!row) return new Response("Not found", { status: 404 });

  const slide = slidesOf(row)[ref.slide];
  if (!slide) return new Response("Not found", { status: 404 });

  const jpeg = await renderSlide(slide, { background: row.background, text: row.text });
  return new Response(new Uint8Array(jpeg), {
    headers: {
      "content-type": "image/jpeg",
      "cache-control": "private, max-age=600",
      "x-robots-tag": "noindex",
    },
  });
}
