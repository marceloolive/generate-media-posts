import "server-only";

import { eq } from "drizzle-orm";

import { getDb } from "@/db/client";
import { instagramConnections } from "@/db/schema";
import { decrypt, encrypt } from "@/lib/crypto";

export type Connection = {
  accountId: string;
  igUserId: string;
  username: string;
  token: string;
  tokenExpiresAt: Date;
  refreshedAt: Date;
};

/** For the server only: the connection with its token decrypted. */
export async function getConnection(accountId: string): Promise<Connection | null> {
  const [row] = await getDb()
    .select()
    .from(instagramConnections)
    .where(eq(instagramConnections.accountId, accountId));
  if (!row) return null;
  return {
    accountId: row.accountId,
    igUserId: row.igUserId,
    username: row.username,
    token: decrypt(row.accessToken),
    tokenExpiresAt: row.tokenExpiresAt,
    refreshedAt: row.refreshedAt,
  };
}

/** What screens may show about a connection. Never includes the token. */
export async function getConnectionSummary(accountId: string) {
  const [row] = await getDb()
    .select({
      username: instagramConnections.username,
      tokenExpiresAt: instagramConnections.tokenExpiresAt,
      connectedAt: instagramConnections.connectedAt,
    })
    .from(instagramConnections)
    .where(eq(instagramConnections.accountId, accountId));
  return row ?? null;
}

export async function saveConnection(opts: {
  accountId: string;
  igUserId: string;
  username: string;
  token: string;
  tokenExpiresAt: Date;
  permissions: string;
}) {
  const values = {
    accountId: opts.accountId,
    igUserId: opts.igUserId,
    username: opts.username,
    accessToken: encrypt(opts.token),
    tokenExpiresAt: opts.tokenExpiresAt,
    permissions: opts.permissions,
    refreshedAt: new Date(),
  };
  await getDb()
    .insert(instagramConnections)
    .values(values)
    .onConflictDoUpdate({ target: instagramConnections.accountId, set: values });
}

export async function updateToken(accountId: string, token: string, expiresAt: Date) {
  await getDb()
    .update(instagramConnections)
    .set({ accessToken: encrypt(token), tokenExpiresAt: expiresAt, refreshedAt: new Date() })
    .where(eq(instagramConnections.accountId, accountId));
}

export async function deleteConnection(accountId: string) {
  await getDb().delete(instagramConnections).where(eq(instagramConnections.accountId, accountId));
}

/** Used by Meta's data deletion and deauthorize callbacks. */
export async function deleteConnectionByIgUser(igUserId: string) {
  const deleted = await getDb()
    .delete(instagramConnections)
    .where(eq(instagramConnections.igUserId, igUserId))
    .returning({ accountId: instagramConnections.accountId });
  return deleted.length;
}
