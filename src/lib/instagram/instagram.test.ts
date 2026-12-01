import { randomBytes } from "node:crypto";

import { describe, expect, it, vi } from "vitest";

import { InstagramError, authorizeUrl, createGraph } from "./graph";
import { mediaKey, signMedia, verifyMedia } from "./media-token";
import { makeSignedRequest, parseSignedRequest } from "./signed-request";

const key = mediaKey(randomBytes(32));
const versionId = "5f39ee7d-fa07-4d05-b9a4-f162c34570da";

describe("media links", () => {
  it("accepts a valid link and rejects an expired one", () => {
    const token = signMedia({ versionId, slide: 2, expiresAt: 2_000 }, key);
    expect(verifyMedia(token, 1_000, key)).toEqual({ versionId, slide: 2, expiresAt: 2_000 });
    expect(verifyMedia(token, 3_000, key)).toBeNull();
  });

  it("rejects a link signed with another key or altered", () => {
    const token = signMedia({ versionId, slide: 0, expiresAt: 2_000 }, key);
    expect(verifyMedia(token, 1_000, mediaKey(randomBytes(32)))).toBeNull();
    const [payload, signature] = token.split(".");
    const altered = Buffer.from(`${versionId}.5.2000`).toString("base64url");
    expect(verifyMedia(`${altered}.${signature}`, 1_000, key)).toBeNull();
    expect(verifyMedia(payload, 1_000, key)).toBeNull();
  });
});

describe("signed_request", () => {
  it("returns the payload when the signature matches", () => {
    const value = makeSignedRequest({ user_id: "123", algorithm: "HMAC-SHA256" }, "secret");
    expect(parseSignedRequest(value, "secret")?.user_id).toBe("123");
  });

  it("rejects a wrong secret or a malformed value", () => {
    const value = makeSignedRequest({ user_id: "123" }, "secret");
    expect(parseSignedRequest(value, "other")).toBeNull();
    expect(parseSignedRequest("nodot", "secret")).toBeNull();
  });
});

describe("authorizeUrl", () => {
  it("asks for the basic and publishing scopes", () => {
    const url = new URL(authorizeUrl("app1", "https://example.test/cb", "st"));
    expect(url.origin + url.pathname).toBe("https://www.instagram.com/oauth/authorize");
    expect(url.searchParams.get("scope")).toBe(
      "instagram_business_basic,instagram_business_content_publish",
    );
    expect(url.searchParams.get("state")).toBe("st");
  });
});

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

describe("graph client", () => {
  it("exchanges a login code for a long-lived token", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ data: [{ access_token: "short", user_id: "9", permissions: "a,b" }] }),
      )
      .mockResolvedValueOnce(jsonResponse({ access_token: "long", token_type: "bearer", expires_in: 3600 }));
    const graph = createGraph(fetchFn);
    const result = await graph.connect({ appId: "1", appSecret: "s", redirectUri: "https://x/cb", code: "abc#_" });
    expect(result.accessToken).toBe("long");
    expect(result.permissions).toBe("a,b");
    const body = fetchFn.mock.calls[0][1].body as URLSearchParams;
    expect(body.get("code")).toBe("abc");
    expect(String(fetchFn.mock.calls[1][0])).toContain("grant_type=ig_exchange_token");
  });

  it("publishes a carousel: one container per slide, the carousel, then publish", async () => {
    const fetchFn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const body = init?.body as URLSearchParams | undefined;
      if (String(url).endsWith("/media") && body?.get("media_type") === "CAROUSEL") {
        return jsonResponse({ id: "carousel" });
      }
      if (String(url).endsWith("/media")) return jsonResponse({ id: `child-${body?.get("image_url")}` });
      if (String(url).endsWith("/media_publish")) return jsonResponse({ id: "media-1" });
      return jsonResponse({});
    });
    const graph = createGraph(fetchFn);
    const children = [
      await graph.createImage("u", "t", { imageUrl: "a", carouselItem: true }),
      await graph.createImage("u", "t", { imageUrl: "b", carouselItem: true }),
    ];
    const carousel = await graph.createCarousel("u", "t", { children, caption: "hi" });
    expect(carousel).toBe("carousel");
    expect(await graph.publish("u", "t", carousel)).toBe("media-1");
    const carouselBody = fetchFn.mock.calls[2][1]?.body as URLSearchParams;
    expect(carouselBody.get("children")).toBe("child-a,child-b");
  });

  it("classifies an invalid token and a rate limit", async () => {
    const invalid = createGraph(
      vi.fn().mockResolvedValue(jsonResponse({ error: { code: 190, type: "OAuthException" } }, 400)),
    );
    await expect(invalid.me("t")).rejects.toMatchObject({ code: "token_invalid" });

    const limited = createGraph(vi.fn().mockResolvedValue(jsonResponse({ error: { code: 4 } }, 400)));
    const error = await limited.me("t").catch((e: InstagramError) => e);
    expect(error).toBeInstanceOf(InstagramError);
    expect((error as InstagramError).retry).toBe(true);
  });

  it("treats a network failure as unreachable", async () => {
    const graph = createGraph(vi.fn().mockRejectedValue(new Error("offline")));
    await expect(graph.me("t")).rejects.toMatchObject({ code: "unreachable" });
  });
});
