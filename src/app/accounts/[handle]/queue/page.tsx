import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { FORMAT_GLYPH, StatusStrip } from "@/components/marks";
import { PostCover, SlideCard, paletteOf, type Palette } from "@/components/post-cover";
import { calendarStart } from "@/demo/generate";
import { getLocale, getMessages } from "@/i18n/messages";
import { canDecide, requireUser } from "@/lib/auth/session";
import { regenerateDueDemoPosts } from "@/lib/demo-regeneration";
import { feedWindow } from "@/lib/feed";
import { longSlotLabel, slotLabel } from "@/lib/format";
import {
  getAccount,
  getPostDetail,
  listCalendarPosts,
  listQueue,
  listRejectionReasons,
  type CalendarPost,
  type PostDetail,
} from "@/lib/queries";

import Loading from "../loading";
import styles from "./queue.module.css";
import { QueueView } from "./queue-view";

async function QueuePageContent({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ post?: string }>;
}) {
  const user = await requireUser();
  const [{ handle }, { post: requested }] = await Promise.all([params, searchParams]);
  const account = await getAccount(handle);
  if (!account) notFound();
  await regenerateDueDemoPosts(account);

  const t = getMessages();
  const [queue, reasons] = await Promise.all([
    listQueue(account.id),
    listRejectionReasons(account.id),
  ]);

  if (queue.length === 0) {
    return (
      <main className={styles.emptyQueue}>
        <h1>{t.queue.title}</h1>
        <p>{t.queue.empty}</p>
      </main>
    );
  }

  const selectedId = queue.some((p) => p.id === requested) ? requested! : queue[0].id;
  const [detail, calendar] = await Promise.all([
    getPostDetail(account.id, selectedId),
    listCalendarPosts(account.id, calendarStart(new Date())),
  ]);

  return (
    <QueueView
      locale={getLocale()}
      handle={account.handle}
      items={queue.map((p) => ({
        id: p.id,
        format: p.format,
        slot: slotLabel(p.scheduledAt),
        hook: p.hook,
      }))}
      selectedId={detail ? selectedId : null}
      hasSelectionParam={Boolean(requested)}
      canDecide={canDecide(user)}
      reasons={reasons}
      preview={detail && <Preview detail={detail} palette={paletteOf(account)} />}
      panel={
        detail ? (
          <Panel
            detail={detail}
            handle={account.handle}
            palette={paletteOf(account)}
            feed={feedWindow(calendar, detail.id)}
          />
        ) : (
          <p className={styles.selectHint}>{t.queue.selectPost}</p>
        )
      }
    />
  );
}

function Preview({ detail, palette }: { detail: PostDetail; palette: Palette }) {
  const t = getMessages();
  const current = detail.versions[0];
  return (
    <section className={styles.preview} aria-label={t.queue.preview}>
      <Link href="?" className={styles.back} scroll={false} replace>
        ‹ {t.queue.back}
      </Link>
      <div className={styles.previewFrame}>
        <PostCover palette={palette} hook={current?.hook ?? null} format={detail.format} />
        <StatusStrip status={detail.status} />
      </div>
      {detail.format === "carousel" && current?.slides && current.slides.length > 1 ? (
        <ol className={styles.slideStrip} aria-label={t.generation.slides}>
          {current.slides.slice(1).map((slide, i, rest) => (
            <li key={i}>
              <SlideCard
                palette={palette}
                index={i + 2}
                total={rest.length + 1}
                title={slide.title}
                body={slide.body}
              />
            </li>
          ))}
        </ol>
      ) : (
        detail.format === "carousel" &&
        current && <p className={styles.slides}>{t.queue.slides(current.slideCount)}</p>
      )}
    </section>
  );
}

function Panel({
  detail,
  handle,
  palette,
  feed,
}: {
  detail: PostDetail;
  handle: string;
  palette: Palette;
  feed: CalendarPost[];
}) {
  const t = getMessages();
  const [current, previous] = detail.versions;
  const previousRejection = previous?.reviews.find(
    (r) => r.decision === "rejected" && !r.undoneAt,
  );

  return (
    <>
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
        {current && (
          <li>
            {t.queue.version(current.version)}
            {", "}
            <Link href={`/accounts/${handle}/posts/${detail.id}`}>{t.queue.viewHistory}</Link>
            {", "}
            <Link href={`/accounts/${handle}/posts/${detail.id}?edit=1#edit`}>{t.edit.open}</Link>
          </li>
        )}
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
                  palette={palette}
                  hook={p.hook}
                  format={p.format}
                  size="tile"
                  label={
                    p.id === detail.id ? `${t.queue.thisPost}: ${p.hook ?? ""}` : (p.hook ?? "")
                  }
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
    </>
  );
}

/** Data streams in behind the loading state, so navigation is never blocked. */
export default function QueuePage({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ post?: string }>;
}) {
  return (
    <Suspense fallback={<Loading />}>
      <QueuePageContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
