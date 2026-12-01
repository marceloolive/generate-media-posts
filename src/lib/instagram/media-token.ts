import { createHmac, timingSafeEqual } from "node:crypto";

import { readKey } from "@/lib/crypto";

/**
 * Signed, expiring links for post images. Instagram downloads each image from
 * this installation while publishing, so the image route is public, but only
 * a link signed here, and not yet expired, returns an image.
 */
export type MediaRef = { versionId: string; slide: number; expiresAt: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A key for media links only, derived from ENCRYPTION_KEY. */
function mediaKey(key = readKey()) {
  return createHmac("sha256", key).update("media-links-v1").digest();
}

function sign(payload: string, key: Buffer) {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

export function signMedia(ref: MediaRef, key = mediaKey()): string {
  const payload = Buffer.from(`${ref.versionId}.${ref.slide}.${ref.expiresAt}`).toString("base64url");
  return `${payload}.${sign(payload, key)}`;
}

/** Returns the reference when the token is valid and not expired, otherwise null. */
export function verifyMedia(token: string, now = Date.now(), key = mediaKey()): MediaRef | null {
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload, key));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

  const [versionId, slide, expiresAt] = Buffer.from(payload, "base64url").toString().split(".");
  const ref = { versionId, slide: Number(slide), expiresAt: Number(expiresAt) };
  if (!UUID.test(ref.versionId) || !Number.isInteger(ref.slide) || ref.slide < 0) return null;
  if (!Number.isFinite(ref.expiresAt) || ref.expiresAt < now) return null;
  return ref;
}

export { mediaKey };
