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
      <main className="max-w-xl px-5 py-8">
        <h1 className="mb-2 text-xl font-medium">{t.queue.title}</h1>
        <p className="text-muted-foreground">{t.queue.empty}</p>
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
          <p className="p-8 text-muted-foreground">{t.queue.selectPost}</p>
        )
      }
    />
  );
}

function Preview({ detail, palette }: { detail: PostDetail; palette: Palette }) {
  const t = getMessages();
  const current = detail.versions[0];
  return (
    <section className="flex flex-col items-center overflow-y-auto p-6 max-[1100px]:hidden max-md:group-data-[has-selection=false]/q:hidden max-md:group-data-[has-selection=true]/q:flex max-md:group-data-[has-selection=true]/q:items-stretch max-md:group-data-[has-selection=true]/q:p-4" aria-label={t.queue.preview}>
      <Link href="?" className="hidden font-medium no-underline max-md:mb-3 max-md:inline-block" scroll={false} replace>
        ‹ {t.queue.back}
      </Link>
      <div className="mx-auto grid w-[min(100%,26rem)] justify-items-center gap-1.5">
        <PostCover palette={palette} hook={current?.hook ?? null} format={detail.format} />
        <StatusStrip status={detail.status} />
      </div>
      {detail.format === "carousel" && current?.slides && current.slides.length > 1 ? (
        <ol className="m-0 mt-4 grid w-[min(100%,26rem)] list-none grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2 p-0 max-md:mx-auto" aria-label={t.generation.slides}>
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
        current && <p className="mt-3 text-sm text-muted-foreground">{t.queue.slides(current.slideCount)}</p>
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
      <p className="m-0 font-medium">{longSlotLabel(detail.scheduledAt)}</p>
      <ul className="mt-1 mb-4 list-none p-0 text-muted-foreground">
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

      {current && <h2 className="mb-4 max-w-[22ch] text-[1.625rem] leading-tight font-medium">{current.hook}</h2>}
      {detail.format === "reels" && (
        <p className="mb-4 text-sm text-muted-foreground">{t.reelsStatus.onApproval}</p>
      )}

      {previous && previousRejection && (
        <div className="mb-5 border-l-[3px] border-mulberry pl-3">
          <p className="m-0">{t.queue.previousRejection(previousRejection.authorName, previous.version)}</p>
          <p className="m-0 text-foreground">
            {previousRejection.reason && <strong>{previousRejection.reason}. </strong>}
            {previousRejection.note}
          </p>
        </div>
      )}

      {feed.length > 0 && (
        <figure className="m-0 mb-5">
          <figcaption className="mb-1.5 font-medium">{t.queue.whereInFeed}</figcaption>
          <ol className="m-0 grid max-w-52 list-none grid-cols-3 gap-0.5 p-0">
            {feed.map((p) => (
              <li
                key={p.id}
                data-feed-selected={p.id === detail.id ? "true" : undefined}
                className="grid gap-0.5 not-data-feed-selected:opacity-55 data-feed-selected:outline-2 data-feed-selected:outline-offset-1 data-feed-selected:outline-primary"
              >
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
        <details className="mb-5">
          <summary className="cursor-pointer font-medium">{t.queue.caption}</summary>
          <p className="max-w-[70ch] whitespace-pre-line">{current.caption}</p>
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
