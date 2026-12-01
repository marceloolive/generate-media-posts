import { Readable } from "node:stream";

import { eq } from "drizzle-orm";
import { connection } from "next/server";

import { getDb } from "@/db/client";
import { reelsMedia } from "@/db/schema";
import { verifyMedia } from "@/lib/instagram/media-token";
import { fileSize, readStream } from "@/lib/storage";

/**
 * Serves a Reels file (video or audio) through a signed, expiring link.
 * Public, because Instagram downloads the video while publishing; the same
 * links play previews in the studio. Supports range requests for players.
 */
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const ref = verifyMedia(token.replace(/\.(mp4|m4a|mp3|wav|ogg|webm|aac)$/, ""));
  if (!ref) return new Response("Not found", { status: 404 });

  const [media] = await getDb().select().from(reelsMedia).where(eq(reelsMedia.id, ref.versionId));
  if (!media) return new Response("Not found", { status: 404 });

  let size: number;
  try {
    size = await fileSize(media.filePath);
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const headers: Record<string, string> = {
    "content-type": media.contentType,
    "accept-ranges": "bytes",
    "cache-control": "private, max-age=600",
    "x-robots-tag": "noindex",
  };

  const range = request.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
  if (range && (range[1] || range[2])) {
    let start = range[1] ? Number(range[1]) : size - Number(range[2]);
    let end = range[1] && range[2] ? Number(range[2]) : size - 1;
    start = Math.max(0, start);
    end = Math.min(end, size - 1);
    if (start > end) {
      return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
    }
    const body = Readable.toWeb(readStream(media.filePath, { start, end })) as ReadableStream;
    return new Response(body, {
      status: 206,
      headers: { ...headers, "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1) },
    });
  }

  const body = Readable.toWeb(readStream(media.filePath)) as ReadableStream;
  return new Response(body, { headers: { ...headers, "content-length": String(size) } });
}
