import { timingSafeEqual } from "node:crypto";

import { and, eq, ne } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { getDb } from "@/db/client";
import { accounts, instagramConnections } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { saveConnection } from "@/lib/instagram/connection";
import { InstagramError, createGraph } from "@/lib/instagram/graph";
import { CALLBACK_PATH, OAUTH_STATE_COOKIE, appUrl, getMetaApp } from "@/lib/instagram/settings";

function sameText(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Instagram sends people back here after they log in and allow access. */
export async function GET(request: NextRequest) {
  const store = await cookies();
  const saved = store.get(OAUTH_STATE_COOKIE)?.value ?? "";
  store.delete({ name: OAUTH_STATE_COOKIE, path: CALLBACK_PATH });

  const dot = saved.indexOf(".");
  const expectedState = saved.slice(0, dot);
  const handle = saved.slice(dot + 1);
  const params = request.nextUrl.searchParams;
  const back = (status: string) =>
    NextResponse.redirect(
      new URL(handle ? `/accounts/${handle}/integrations?instagram=${status}` : "/", request.url),
    );

  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.url));
  if (user.role !== "admin") return back("not_allowed");
  if (dot <= 0 || !sameText(params.get("state") ?? "", expectedState)) return back("state_mismatch");
  if (params.get("error")) return back("denied");

  const code = params.get("code");
  const [app, base] = [await getMetaApp(), appUrl()];
  if (!code || !app || !base) return back("not_configured");

  const [account] = await getDb().select().from(accounts).where(eq(accounts.handle, handle));
  if (!account || account.isDemo) return back("demo");

  try {
    const graph = createGraph();
    const token = await graph.connect({
      appId: app.appId,
      appSecret: app.appSecret,
      redirectUri: `${base}${CALLBACK_PATH}`,
      code,
    });
    const profile = await graph.me(token.accessToken);

    // One Instagram account can belong to only one studio account.
    const [elsewhere] = await getDb()
      .select({ accountId: instagramConnections.accountId })
      .from(instagramConnections)
      .where(
        and(
          eq(instagramConnections.igUserId, profile.igUserId),
          ne(instagramConnections.accountId, account.id),
        ),
      );
    if (elsewhere) return back("in_use");

    await saveConnection({
      accountId: account.id,
      igUserId: profile.igUserId,
      username: profile.username,
      token: token.accessToken,
      tokenExpiresAt: token.expiresAt,
      permissions: token.permissions,
    });
    return back("connected");
  } catch (error) {
    console.error("[instagram] login failed:", error instanceof Error ? error.message : error);
    return back(error instanceof InstagramError ? error.code : "unexpected");
  }
}
