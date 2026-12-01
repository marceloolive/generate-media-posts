import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { FORMAT_GLYPH, StatusLabel, StatusStrip } from "@/components/marks";
import { PostCover } from "@/components/post-cover";
import { getMessages } from "@/i18n/messages";
import { requireUser } from "@/lib/auth/session";
import { regenerateDueDemoPosts } from "@/lib/demo-regeneration";
import { longSlotLabel, timeLabel } from "@/lib/format";
import { getAccount, getPostDetail } from "@/lib/queries";

import Loading from "../../loading";
import styles from "./post.module.css";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function PostPageContent({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string; postId: string }>;
  searchParams: Promise<{ v?: string }>;
}) {
  await requireUser();
  const [{ handle, postId }, { v }] = await Promise.all([params, searchParams]);
  if (!UUID.test(postId)) notFound();
  const account = await getAccount(handle);
  if (!account) notFound();
  await regenerateDueDemoPosts(account);
  const detail = await getPostDetail(account.id, postId);
  if (!detail) notFound();

  const t = getMessages();
  const latest = detail.versions[0];
  const shown = detail.versions.find((x) => String(x.version) === v) ?? latest;
  const before = shown && detail.versions.find((x) => x.version === shown.version - 1);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href={`/accounts/${handle}/queue`}>‹ {t.queue.back}</Link>
        <p>{longSlotLabel(detail.scheduledAt)}</p>
        <p>
          <span aria-hidden="true">{FORMAT_GLYPH[detail.format]}</span> {t.format[detail.format]}
        </p>
        {detail.lineName && <p>{detail.lineName}</p>}
        <p>
          <StatusLabel status={detail.status} />
          {latest && `, ${t.queue.version(latest.version)}`}
        </p>
      </header>

      <div className={styles.body}>
        <section className={styles.preview} aria-label={t.queue.preview}>
          <PostCover accountHandle={handle} hook={shown?.hook ?? null} format={detail.format} />
          <StatusStrip status={shown === latest ? detail.status : "rejected"} />
          {detail.status === "waiting" && shown === latest && (
            <Link className={styles.decide} href={`/accounts/${handle}/queue?post=${detail.id}`}>
              {t.queue.approve} / {t.queue.reject}
            </Link>
          )}
        </section>

        <section className={styles.content}>
          {shown ? (
            <>
              <h1 className={styles.hook}>{shown.hook}</h1>
              {before && before.hook !== shown.hook && (
                <p className={styles.before}>
                  {t.post.previousHook(before.version)} “{before.hook}”
                </p>
              )}

              <details open>
                <summary>{t.queue.caption}</summary>
                <p className={styles.text}>{shown.caption}</p>
              </details>
              <details>
                <summary>{t.post.hashtags}</summary>
                <p className={styles.text}>{shown.hashtags || t.post.noHashtags}</p>
              </details>
              <details>
                <summary>{t.post.altText}</summary>
                <p className={styles.text}>{shown.altText}</p>
              </details>
            </>
          ) : (
            <p>{t.post.generatingNote}</p>
          )}

          <h2 className={styles.historyTitle}>{t.post.history}</h2>
          <ol className={styles.history}>
            {detail.versions.map((version) => (
              <li key={version.id} aria-current={version === shown ? "true" : undefined}>
                {version.reviews.map((review) => (
                  <div
                    key={review.createdAt.toISOString()}
                    className={styles.event}
                    data-undone={review.undoneAt ? "true" : undefined}
                  >
                    <StatusStrip status={review.decision === "approved" ? "approved" : "rejected"} />
                    <p>
                      <Link href={`?v=${version.version}`} replace scroll={false}>
                        v{version.version}
                      </Link>{" "}
                      {t.status[review.decision]}, {review.authorName}, {timeLabel(review.createdAt)}
                      {review.undoneAt && ` (${t.post.undoneNote})`}
                    </p>
                    {(review.reason || review.note) && (
                      <p className={styles.note}>
                        {review.reason && <strong>{review.reason}. </strong>}
                        {review.note}
                      </p>
                    )}
                  </div>
                ))}
                <div className={styles.event}>
                  <StatusStrip status="generating" />
                  <p>
                    <Link
                      href={`?v=${version.version}`}
                      replace
                      scroll={false}
                      aria-label={t.post.showVersion(version.version)}
                    >
                      v{version.version}
                    </Link>{" "}
                    {t.post.generated}, {timeLabel(version.createdAt)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  );
}

export default function PostPage({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string; postId: string }>;
  searchParams: Promise<{ v?: string }>;
}) {
  return (
    <Suspense fallback={<Loading />}>
      <PostPageContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
