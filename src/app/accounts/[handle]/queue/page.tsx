import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { FORMAT_GLYPH, FormatGlyph, StatusStrip } from "@/components/marks";
import { PostCover } from "@/components/post-cover";
import { calendarStart } from "@/demo/generate";
import { getMessages } from "@/i18n/messages";
import { feedWindow } from "@/lib/feed";
import { longSlotLabel, slotLabel } from "@/lib/format";
import {
  getAccount,
  getPostDetail,
  listCalendarPosts,
  listQueue,
  type PostDetail,
} from "@/lib/queries";

import Loading from "../loading";
import styles from "./queue.module.css";

async function QueuePageContent({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ post?: string }>;
}) {
  const [{ handle }, { post: requested }] = await Promise.all([params, searchParams]);
  const account = await getAccount(handle);
  if (!account) notFound();

  const t = getMessages();
  const queue = await listQueue(account.id);
  const selectedId = queue.some((p) => p.id === requested) ? requested : queue[0]?.id;
  const [detail, calendar] = selectedId
    ? await Promise.all([
        getPostDetail(account.id, selectedId),
        listCalendarPosts(account.id, calendarStart(new Date())),
      ])
    : [null, []];

  if (queue.length === 0) {
    return (
      <main className={styles.emptyQueue}>
        <h1>{t.queue.title}</h1>
        <p>{t.queue.empty}</p>
      </main>
    );
  }

  return (
    <main className={styles.queue} data-has-selection={requested ? "true" : "false"}>
      <h1 className="visually-hidden">{t.queue.title}</h1>

      <section className={styles.list} aria-label={t.queue.waitingCount(queue.length)}>
        <p className={styles.listHeading}>{t.queue.waitingCount(queue.length)}</p>
        <ol>
          {queue.map((item) => (
            <li key={item.id}>
              <Link
                href={`?post=${item.id}`}
                className={styles.listItem}
                aria-current={item.id === selectedId ? "true" : undefined}
                scroll={false}
              >
                <span className={styles.listMeta}>
                  <FormatGlyph format={item.format} />
                  <span>{slotLabel(item.scheduledAt)}</span>
                </span>
                <span className={styles.listHook}>{item.hook}</span>
                <StatusStrip status={item.status} />
              </Link>
            </li>
          ))}
        </ol>
      </section>

      {detail ? (
        <Review detail={detail} handle={account.handle} feed={feedWindow(calendar, detail.id)} />
      ) : (
        <p className={styles.selectHint}>{t.queue.selectPost}</p>
      )}
    </main>
  );
}

function Review({
  detail,
  handle,
  feed,
}: {
  detail: PostDetail;
  handle: string;
  feed: Awaited<ReturnType<typeof listCalendarPosts>>;
}) {
  const t = getMessages();
  const [current, previous] = detail.versions;
  const previousRejection = previous?.reviews.find((r) => r.decision === "rejected");

  return (
    <>
      <section className={styles.preview} aria-label={t.queue.preview}>
        <Link href="?" className={styles.back} scroll={false}>
          ‹ {t.queue.back}
        </Link>
        <div className={styles.previewFrame}>
          <PostCover accountHandle={handle} hook={current?.hook ?? null} format={detail.format} />
          <StatusStrip status={detail.status} />
        </div>
        {detail.format === "carousel" && current && (
          <p className={styles.slides}>{t.queue.slides(current.slideCount)}</p>
        )}
      </section>

      <section className={styles.panel} aria-label={current?.hook}>
        <p className={styles.when}>{longSlotLabel(detail.scheduledAt)}</p>
        <ul className={styles.facts}>
          <li>
            <span aria-hidden="true">{FORMAT_GLYPH[detail.format]}</span> {t.format[detail.format]}
            {detail.format === "carousel" && current && `, ${t.queue.slides(current.slideCount)}`}
          </li>
          {detail.lineName && (
            <li>
              {t.queue.line}: {detail.lineName}
            </li>
          )}
          {current && <li>{t.queue.version(current.version)}</li>}
        </ul>

        {current && <h2 className={styles.hook}>{current.hook}</h2>}

        {previous && previousRejection && (
          <div className={styles.previous}>
            <p>{t.queue.previousRejection(previousRejection.authorName, previous.version)}</p>
            <p className={styles.previousNote}>
              {previousRejection.reason && <strong>{previousRejection.reason}. </strong>}
              {previousRejection.note}
            </p>
          </div>
        )}

        {feed.length > 0 && (
          <figure className={styles.feed}>
            <figcaption>{t.queue.whereInFeed}</figcaption>
            <ol className={styles.feedGrid}>
              {feed.map((p) => (
                <li key={p.id} data-selected={p.id === detail.id ? "true" : undefined}>
                  <PostCover
                    accountHandle={handle}
                    hook={p.hook}
                    format={p.format}
                    size="tile"
                    label={p.id === detail.id ? `${t.queue.thisPost}: ${p.hook ?? ""}` : (p.hook ?? "")}
                  />
                  <StatusStrip status={p.status} />
                </li>
              ))}
            </ol>
          </figure>
        )}

        {current && (
          <details className={styles.caption}>
            <summary>{t.queue.caption}</summary>
            <p>{current.caption}</p>
          </details>
        )}

        <div className={styles.actions}>
          <button type="button" disabled>
            {t.queue.approve} <kbd>A</kbd>
          </button>
          <button type="button" disabled>
            {t.queue.reject} <kbd>R</kbd>
          </button>
        </div>
        <p className={styles.actionsHint}>{t.queue.actionsSoon}</p>
      </section>
    </>
  );
}

/** Data streams in behind the loading state, so navigation is never blocked. */
export default function QueuePage({ params, searchParams }: { params: Promise<{ handle: string }>; searchParams: Promise<{ post?: string }> }) {
  return (
    <Suspense fallback={<Loading />}>
      <QueuePageContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
