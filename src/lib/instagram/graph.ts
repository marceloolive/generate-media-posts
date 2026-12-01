/**
 * Client for the Instagram API with Instagram Login.
 * Docs: https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login
 *
 * `fetch` is injectable so the flow can be tested without the network.
 */
export const GRAPH = "https://graph.instagram.com/v27.0";
const AUTHORIZE = "https://www.instagram.com/oauth/authorize";
const TOKEN = "https://api.instagram.com/oauth/access_token";
const EXCHANGE = "https://graph.instagram.com/access_token";
const REFRESH = "https://graph.instagram.com/refresh_access_token";

export const SCOPES = ["instagram_business_basic", "instagram_business_content_publish"];

/** Why a call failed. The interface turns each code into a message. */
export type InstagramErrorCode =
  | "token_invalid"
  | "rate_limited"
  | "media_rejected"
  | "unreachable"
  | "unexpected";

export class InstagramError extends Error {
  constructor(
    readonly code: InstagramErrorCode,
    detail?: string,
  ) {
    super(detail ? `${code}: ${detail}` : code);
  }

  /** Whether trying again later may help. */
  get retry() {
    return this.code === "rate_limited" || this.code === "unreachable" || this.code === "unexpected";
  }
}

type Fetch = typeof fetch;

type GraphErrorBody = {
  error?: { code?: number; error_subcode?: number; message?: string; type?: string };
  error_type?: string;
  error_message?: string;
};

function classify(status: number, body: GraphErrorBody): InstagramError {
  const code = body.error?.code;
  const message = body.error?.message ?? body.error_message;
  if (code === 190 || body.error?.type === "OAuthException" || body.error_type === "OAuthException") {
    if (code === 4 || code === 17 || code === 32 || code === 613) {
      return new InstagramError("rate_limited", message);
    }
    return new InstagramError("token_invalid", message);
  }
  if (code === 4 || code === 17 || code === 32 || code === 613 || status === 429) {
    return new InstagramError("rate_limited", message);
  }
  if (code === 9004 || code === 36003 || (code && code >= 2207000 && code < 2208000)) {
    return new InstagramError("media_rejected", message);
  }
  if (status >= 500) return new InstagramError("unreachable", message);
  return new InstagramError("unexpected", message ?? `HTTP ${status}`);
}

async function call<T>(fetchFn: Fetch, url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetchFn(url, { ...init, cache: "no-store" });
  } catch (error) {
    throw new InstagramError("unreachable", error instanceof Error ? error.message : undefined);
  }
  const body = (await response.json().catch(() => ({}))) as T & GraphErrorBody;
  if (!response.ok || body.error) throw classify(response.status, body);
  return body;
}

function form(values: Record<string, string>) {
  return { method: "POST", body: new URLSearchParams(values) } satisfies RequestInit;
}

export function authorizeUrl(appId: string, redirectUri: string, state: string) {
  const url = new URL(AUTHORIZE);
  url.searchParams.set("client_id", appId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", SCOPES.join(","));
  url.searchParams.set("state", state);
  return url.toString();
}

export type LongLivedToken = { accessToken: string; expiresAt: Date };

export function createGraph(fetchFn: Fetch = fetch) {
  return {
    /** Code from the login redirect → long-lived token (60 days), with the granted permissions. */
    async connect(opts: { appId: string; appSecret: string; redirectUri: string; code: string }) {
      const short = await call<{
        data?: { access_token: string; user_id: string; permissions?: string }[];
        access_token?: string;
        user_id?: string | number;
        permissions?: string | string[];
      }>(
        fetchFn,
        TOKEN,
        form({
          client_id: opts.appId,
          client_secret: opts.appSecret,
          grant_type: "authorization_code",
          redirect_uri: opts.redirectUri,
          code: opts.code.replace(/#_$/, ""),
        }),
      );
      // The docs show the result wrapped in `data`; older responses were flat.
      const first = short.data?.[0];
      const shortToken = first?.access_token ?? short.access_token;
      if (!shortToken) throw new InstagramError("unexpected", "no access token");
      const rawPermissions = first?.permissions ?? short.permissions ?? "";
      const permissions = Array.isArray(rawPermissions) ? rawPermissions.join(",") : rawPermissions;

      const long = await this.exchange(opts.appSecret, shortToken);
      return { ...long, permissions };
    },

    async exchange(appSecret: string, shortToken: string): Promise<LongLivedToken> {
      const url = new URL(EXCHANGE);
      url.searchParams.set("grant_type", "ig_exchange_token");
      url.searchParams.set("client_secret", appSecret);
      url.searchParams.set("access_token", shortToken);
      const body = await call<{ access_token: string; expires_in: number }>(fetchFn, url.toString());
      return { accessToken: body.access_token, expiresAt: new Date(Date.now() + body.expires_in * 1000) };
    },

    /** Long-lived tokens can be refreshed once they are 24 hours old, for another 60 days. */
    async refresh(token: string): Promise<LongLivedToken> {
      const url = new URL(REFRESH);
      url.searchParams.set("grant_type", "ig_refresh_token");
      url.searchParams.set("access_token", token);
      const body = await call<{ access_token: string; expires_in: number }>(fetchFn, url.toString());
      return { accessToken: body.access_token, expiresAt: new Date(Date.now() + body.expires_in * 1000) };
    },

    async me(token: string): Promise<{ igUserId: string; username: string }> {
      const url = new URL(`${GRAPH}/me`);
      url.searchParams.set("fields", "user_id,username");
      url.searchParams.set("access_token", token);
      const body = await call<{
        data?: { user_id: string; username: string }[];
        user_id?: string | number;
        username?: string;
      }>(fetchFn, url.toString());
      const row = body.data?.[0] ?? body;
      if (!row.user_id || !row.username) throw new InstagramError("unexpected", "profile without id");
      return { igUserId: String(row.user_id), username: row.username };
    },

    /** Posts left in the account's 24-hour publishing quota, or null if unknown. */
    async quotaLeft(igUserId: string, token: string): Promise<number | null> {
      const url = new URL(`${GRAPH}/${igUserId}/content_publishing_limit`);
      url.searchParams.set("fields", "quota_usage,config");
      url.searchParams.set("access_token", token);
      try {
        const body = await call<{
          data?: { quota_usage?: number; config?: { quota_total?: number } }[];
        }>(fetchFn, url.toString());
        const row = body.data?.[0];
        if (row?.quota_usage === undefined || row.config?.quota_total === undefined) return null;
        return row.config.quota_total - row.quota_usage;
      } catch (error) {
        if (error instanceof InstagramError && error.code === "token_invalid") throw error;
        return null;
      }
    },

    async createImage(
      igUserId: string,
      token: string,
      opts: { imageUrl: string; caption?: string; altText?: string; carouselItem?: boolean },
    ) {
      const values: Record<string, string> = { image_url: opts.imageUrl, access_token: token };
      if (opts.carouselItem) values.is_carousel_item = "true";
      if (opts.caption) values.caption = opts.caption;
      if (opts.altText) values.alt_text = opts.altText.slice(0, 1000);
      const body = await call<{ id: string }>(fetchFn, `${GRAPH}/${igUserId}/media`, form(values));
      return body.id;
    },

    /** A Reels container. Instagram downloads the video from `videoUrl` (MP4, H.264, AAC). */
    async createReel(igUserId: string, token: string, opts: { videoUrl: string; caption: string }) {
      const body = await call<{ id: string }>(
        fetchFn,
        `${GRAPH}/${igUserId}/media`,
        form({
          media_type: "REELS",
          video_url: opts.videoUrl,
          caption: opts.caption,
          share_to_feed: "true",
          access_token: token,
        }),
      );
      return body.id;
    },

    async createCarousel(igUserId: string, token: string, opts: { children: string[]; caption: string }) {
      const body = await call<{ id: string }>(
        fetchFn,
        `${GRAPH}/${igUserId}/media`,
        form({
          media_type: "CAROUSEL",
          children: opts.children.join(","),
          caption: opts.caption,
          access_token: token,
        }),
      );
      return body.id;
    },

    async containerStatus(containerId: string, token: string) {
      const url = new URL(`${GRAPH}/${containerId}`);
      url.searchParams.set("fields", "status_code,status");
      url.searchParams.set("access_token", token);
      return call<{ status_code: "EXPIRED" | "ERROR" | "FINISHED" | "IN_PROGRESS" | "PUBLISHED"; status?: string }>(
        fetchFn,
        url.toString(),
      );
    },

    async publish(igUserId: string, token: string, containerId: string) {
      const body = await call<{ id: string }>(
        fetchFn,
        `${GRAPH}/${igUserId}/media_publish`,
        form({ creation_id: containerId, access_token: token }),
      );
      return body.id;
    },

    async permalink(mediaId: string, token: string) {
      const url = new URL(`${GRAPH}/${mediaId}`);
      url.searchParams.set("fields", "permalink");
      url.searchParams.set("access_token", token);
      const body = await call<{ permalink?: string }>(fetchFn, url.toString());
      return body.permalink ?? null;
    },

    async recentMedia(igUserId: string, token: string, limit = 12) {
      const url = new URL(`${GRAPH}/${igUserId}/media`);
      url.searchParams.set("fields", "id,media_type,media_url,thumbnail_url,permalink,timestamp,caption");
      url.searchParams.set("limit", String(limit));
      url.searchParams.set("access_token", token);
      const body = await call<{
        data: {
          id: string;
          media_type: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM";
          media_url?: string;
          thumbnail_url?: string;
          permalink: string;
          timestamp: string;
          caption?: string;
        }[];
      }>(fetchFn, url.toString());
      return body.data;
    },
  };
}

export type Graph = ReturnType<typeof createGraph>;
