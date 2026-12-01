import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Encryption at rest for secrets such as API keys and Instagram tokens.
 * AES-256-GCM with a random 96-bit IV per value.
 * Format: v1.<iv>.<auth tag>.<ciphertext>, each part in base64url.
 *
 * The key comes from ENCRYPTION_KEY (32 bytes, base64). It is never stored in
 * the database, so a copy of the database alone does not reveal the secrets.
 */
const VERSION = "v1";

export class MissingEncryptionKeyError extends Error {
  constructor() {
    super(
      "ENCRYPTION_KEY is not set. Generate one with `openssl rand -base64 32` and add it to .env.",
    );
  }
}

export function readKey(value = process.env.ENCRYPTION_KEY): Buffer {
  if (!value) throw new MissingEncryptionKeyError();
  const key = Buffer.from(value, "base64");
  if (key.length !== 32) {
    throw new Error("ENCRYPTION_KEY must be 32 bytes encoded in base64 (openssl rand -base64 32).");
  }
  return key;
}

export function hasEncryptionKey() {
  try {
    readKey();
    return true;
  } catch {
    return false;
  }
}

export function encrypt(plain: string, key = readKey()): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [VERSION, iv, cipher.getAuthTag(), data].map((p) =>
    typeof p === "string" ? p : p.toString("base64url"),
  ).join(".");
}

export function decrypt(sealed: string, key = readKey()): string {
  const [version, iv, tag, data] = sealed.split(".");
  if (version !== VERSION || !iv || !tag || data === undefined) {
    throw new Error("Unrecognized encrypted value.");
  }
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(data, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
