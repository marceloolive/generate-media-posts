import "server-only";

import { randomBytes } from "node:crypto";

import { deleteConnectionByIgUser } from "./connection";
import { appUrl, getMetaApp } from "./settings";
import { parseSignedRequest } from "./signed-request";

/**
 * Handles Meta's data deletion and deauthorize callbacks: both send a signed
 * request naming the Instagram user, and both remove that user's connection
 * (and with it the stored token). Posts stay, because they belong to the team.
 */
export async function handleMetaCallback(request: Request) {
  const app = await getMetaApp();
  if (!app) return { status: 503 as const, body: { error: "not configured" } };

  const form = await request.formData().catch(() => null);
  const signed = form?.get("signed_request");
  const data = typeof signed === "string" ? parseSignedRequest(signed, app.appSecret) : null;
  if (!data?.user_id) return { status: 400 as const, body: { error: "invalid signed_request" } };

  await deleteConnectionByIgUser(String(data.user_id));
  const confirmationCode = randomBytes(9).toString("base64url");
  return {
    status: 200 as const,
    body: {
      url: `${appUrl() ?? ""}/data-deletion?code=${confirmationCode}`,
      confirmation_code: confirmationCode,
    },
  };
}
