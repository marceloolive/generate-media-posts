import { randomBytes } from "node:crypto";

import { describe, expect, it } from "vitest";

import { decrypt, encrypt, readKey } from "./crypto";

const key = randomBytes(32);

describe("encrypt and decrypt", () => {
  it("round-trips a secret", () => {
    const sealed = encrypt("sk-ant-example-secret", key);
    expect(sealed.startsWith("v1.")).toBe(true);
    expect(sealed).not.toContain("sk-ant");
    expect(decrypt(sealed, key)).toBe("sk-ant-example-secret");
  });

  it("uses a new IV every time", () => {
    expect(encrypt("same", key)).not.toBe(encrypt("same", key));
  });

  it("refuses a value encrypted with another key", () => {
    const sealed = encrypt("secret", key);
    expect(() => decrypt(sealed, randomBytes(32))).toThrow();
  });

  it("refuses a tampered value", () => {
    const sealed = encrypt("secret", key);
    const parts = sealed.split(".");
    parts[3] = Buffer.from("tampered").toString("base64url");
    expect(() => decrypt(parts.join("."), key)).toThrow();
  });
});

describe("readKey", () => {
  it("requires 32 bytes", () => {
    expect(() => readKey(Buffer.from("short").toString("base64"))).toThrow(/32 bytes/);
    expect(() => readKey("")).toThrow(/ENCRYPTION_KEY/);
    expect(readKey(randomBytes(32).toString("base64"))).toHaveLength(32);
  });
});
