import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE } from "@/lib/auth/cookie";

/**
 * A quick check before rendering: requests without a session cookie go to the
 * login page. The real check (a valid, unexpired session) runs in every page and
 * server action, through requireUser() and requireRole().
 */
export function proxy(request: NextRequest) {
  if (!request.cookies.has(SESSION_COOKIE)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // Everything except the login and first-run pages, static files, signed post
  // images that Instagram downloads, and Meta's callbacks, which check their own signatures.
  matcher: ["/((?!login|setup|_next/|favicon.ico|media/|api/meta/|data-deletion).*)"],
};
