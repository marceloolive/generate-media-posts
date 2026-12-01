import { randomBytes } from "node:crypto";

import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { getDb } from "@/db/client";
import { accounts } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { hasEncryptionKey } from "@/lib/crypto";
import { authorizeUrl } from "@/lib/instagram/graph";
import { CALLBACK_PATH, OAUTH_STATE_COOKIE, appUrl, getMetaApp } from "@/lib/instagram/settings";

/** Starts Instagram login for one account. Admins only. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const back = (status: string) =>
    NextResponse.redirect(new URL(`/accounts/${handle}/integrations?instagram=${status}`, request.url));

  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.url));
  if (user.role !== "admin") return back("not_allowed");

  const [account] = await getDb().select().from(accounts).where(eq(accounts.handle, handle));
  if (!account || account.isDemo) return back("demo");

  const [app, base] = [await getMetaApp(), appUrl()];
  if (!app || !base || !hasEncryptionKey()) return back("not_configured");

  // The state ties the login to this account and protects against CSRF.
  const state = randomBytes(24).toString("base64url");
  (await cookies()).set(OAUTH_STATE_COOKIE, `${state}.${account.handle}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "true",
    sameSite: "lax",
    path: CALLBACK_PATH,
    maxAge: 10 * 60,
  });

  return NextResponse.redirect(authorizeUrl(app.appId, `${base}${CALLBACK_PATH}`, state));
}
