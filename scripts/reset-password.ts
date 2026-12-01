/**
 * Sets a new temporary password for a member and signs them out everywhere.
 * Use it when someone, including the only admin, forgets their password.
 *
 * Usage: pnpm user:reset-password person@example.com
 */
import { randomBytes } from "node:crypto";

import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "../src/db/schema";
import { hashPassword } from "../src/lib/auth/password";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error("Pass the member's email: pnpm user:reset-password person@example.com");

  const sql = postgres(url, { max: 1 });
  const db = drizzle(sql, { schema });

  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, email));
  if (!user) {
    await sql.end();
    throw new Error(`No member with the email ${email}.`);
  }

  const temporary = randomBytes(12).toString("base64url");
  await db.transaction(async (tx) => {
    await tx
      .update(schema.users)
      .set({ passwordHash: await hashPassword(temporary) })
      .where(eq(schema.users.id, user.id));
    await tx.delete(schema.sessions).where(eq(schema.sessions.userId, user.id));
    await tx.delete(schema.loginAttempts).where(eq(schema.loginAttempts.email, email));
  });
  await sql.end();

  console.log(`New temporary password for ${user.name} (${email}):`);
  console.log(temporary);
  console.log("Share it privately. It is not stored anywhere else.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
