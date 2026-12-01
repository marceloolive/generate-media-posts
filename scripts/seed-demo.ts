/**
 * Loads the sample accounts and posts used by demo mode.
 * It only replaces demo accounts (is_demo = true); real accounts are never touched.
 *
 * Usage: pnpm db:seed               (replace demo data, with dates starting today)
 *        pnpm db:seed --if-empty    (load only when the database has no accounts)
 */
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "../src/db/schema";
import { demoAccounts, demoRejectionReasons } from "../src/demo/content";
import { calendarStart, generateDemoPosts } from "../src/demo/generate";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");

  const sql = postgres(url, { max: 1 });
  const db = drizzle(sql, { schema });
  const start = calendarStart(new Date());

  // --if-empty: used on container start, so a database with accounts is left alone.
  if (process.argv.includes("--if-empty")) {
    const existing = await db.select({ id: schema.accounts.id }).from(schema.accounts).limit(1);
    if (existing.length > 0) {
      console.log("Accounts already exist; demo data not loaded.");
      await sql.end();
      return;
    }
  }

  await db.transaction(async (tx) => {
    await tx.delete(schema.accounts).where(eq(schema.accounts.isDemo, true));

    for (const [accountIndex, content] of demoAccounts.entries()) {
      const [account] = await tx
        .insert(schema.accounts)
        .values({
          handle: content.handle,
          displayName: content.displayName,
          isDemo: true,
          niche: content.niche,
          audience: content.audience,
          tone: content.tone,
          colorBackground: content.colorBackground,
          colorText: content.colorText,
        })
        .returning();

      const lines = await tx
        .insert(schema.contentLines)
        .values(
          content.contentLines.map((name, i) => ({
            accountId: account.id,
            name,
            description: content.lineDescriptions[i] ?? "",
          })),
        )
        .returning();

      const reasons = await tx
        .insert(schema.rejectionReasons)
        .values(demoRejectionReasons.map((label) => ({ accountId: account.id, label })))
        .returning();

      const demoPosts = generateDemoPosts(content, accountIndex, start);

      for (const post of demoPosts) {
        const [row] = await tx
          .insert(schema.posts)
          .values({
            accountId: account.id,
            scheduledAt: post.scheduledAt,
            format: post.format,
            contentLineId: lines[post.contentLineIndex].id,
            status: post.status,
          })
          .returning({ id: schema.posts.id });

        for (const v of post.versions) {
          const [version] = await tx
            .insert(schema.postVersions)
            .values({
              postId: row.id,
              version: v.version,
              hook: v.hook,
              caption: v.caption,
              hashtags: v.hashtags,
              altText: v.altText,
              slideCount: v.slideCount,
              slides: v.slides,
              script: v.script,
            })
            .returning({ id: schema.postVersions.id });

          if (v.review) {
            await tx.insert(schema.reviews).values({
              postVersionId: version.id,
              decision: v.review.decision,
              reasonId:
                v.review.reasonIndex === undefined ? null : reasons[v.review.reasonIndex].id,
              note: v.review.note ?? null,
              authorName: v.review.authorName,
            });
          }
        }

        if (post.reelsStages) {
          await tx.insert(schema.reelsStages).values(
            Object.entries(post.reelsStages).map(([stage, status]) => ({
              postId: row.id,
              stage: stage as (typeof schema.reelsStage.enumValues)[number],
              status,
            })),
          );
        }
      }

      console.log(`Demo account @${content.handle}: ${demoPosts.length} posts`);
    }
  });

  await sql.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
