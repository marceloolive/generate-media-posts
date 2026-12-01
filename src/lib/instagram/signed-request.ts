import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Meta's `signed_request`, sent to the data deletion and deauthorize callbacks.
 * Format: <signature>.<payload>, both base64url; the signature is
 * HMAC-SHA256 of the encoded payload with the app secret.
 */
export type SignedRequest = { user_id?: string | number; algorithm?: string; issued_at?: number };

export function parseSignedRequest(value: string, appSecret: string): SignedRequest | null {
  const dot = value.indexOf(".");
  if (dot <= 0) return null;
  const signature = Buffer.from(value.slice(0, dot), "base64url");
  const payload = value.slice(dot + 1);
  const expected = createHmac("sha256", appSecret).update(payload).digest();
  if (signature.length !== expected.length || !timingSafeEqual(signature, expected)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as SignedRequest;
    if (data.algorithm && data.algorithm.toUpperCase() !== "HMAC-SHA256") return null;
    return data;
  } catch {
    return null;
  }
}

/** Builds a signed request; used in tests. */
export function makeSignedRequest(data: SignedRequest, appSecret: string) {
  const payload = Buffer.from(JSON.stringify(data)).toString("base64url");
  const signature = createHmac("sha256", appSecret).update(payload).digest("base64url");
  return `${signature}.${payload}`;
}
