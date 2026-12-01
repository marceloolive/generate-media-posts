import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { FORMAT_GLYPH, FormatGlyph, StatusLabel, StatusStrip } from "@/components/marks";
import { PostCover, paletteOf, type Palette } from "@/components/post-cover";
import { CALENDAR_DAYS, calendarStart } from "@/demo/generate";
import { PlanButton } from "@/components/generation-buttons";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getLocale, getMessages } from "@/i18n/messages";
import { canDecide, requireUser } from "@/lib/auth/session";
import { buildWeeks, dayKey, parseDayKey } from "@/lib/calendar";
import { timeOf } from "@/lib/post-times";
import { regenerateDueDemoPosts } from "@/lib/demo-regeneration";
import { getConnection } from "@/lib/instagram/connection";
import { createGraph } from "@/lib/instagram/graph";
import { dayMonth, longSlotLabel, slotLabel } from "@/lib/format";
import {
  getAccount,
  listCalendarPosts,
  listContentLines,
  type CalendarPost,
  type PostStatus,
} from "@/lib/queries";

import Loading from "../loading";

const SELECT =
  "h-9 rounded-md border border-input bg-card px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";
const DIMMABLE = "data-dimmed:opacity-25";

const SUMMARY_ORDER: PostStatus[] = ["approved", "waiting", "rejected", "generating", "published"];

type Search = { view?: string; line?: string; day?: string };

/** Builds a calendar URL, keeping the other filters. */
function hrefWith(current: Search, change: Partial<Search>) {
  const next = { ...current, ...change };
  const params = new URLSearchParams();
  if (next.view === "feed") params.set("view", "feed");
  if (next.line) params.set("line", next.line);
  if (next.day) params.set("day", next.day);
  const query = params.toString();
  return query ? `?${query}` : "?";
}

async function CalendarPageContent({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<Search>;
}) {
  const user = await requireUser();
  const [{ handle }, search] = await Promise.all([params, searchParams]);
  const account = await getAccount(handle);
  if (!account) notFound();
  await regenerateDueDemoPosts(account);

  const t = getMessages();
  const start = calendarStart(new Date());
  const end = new Date(start);
  end.setDate(end.getDate() + CALENDAR_DAYS - 1);

  const [posts, lines] = await Promise.all([
    listCalendarPosts(account.id, start),
    listContentLines(account.id),
  ]);
  const line = lines.find((l) => l.id === search.line);
  const view = search.view === "feed" ? "feed" : "agenda";
  const day = parseDayKey(search.day);
  const current: Search = { view, line: line?.id, day: search.day };

  const counts = new Map<PostStatus, number>();
  for (const p of posts) counts.set(p.status, (counts.get(p.status) ?? 0) + 1);
  const times = account.postTimes;
  // Slots at the account's times that have no post; posts at other times do not fill them.
  const emptySlots = Math.max(
    0,
    CALENDAR_DAYS * times.length - posts.filter((p) => times.includes(timeOf(p.scheduledAt))).length,
  );
  const dimmed = (p: CalendarPost) => (line && p.lineId !== line.id ? "true" : undefined);

  return (
    <main className="flex min-w-0 flex-1 flex-col px-5 py-5">
      <header className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="m-0 text-xl font-medium">{t.calendar.title}</h1>
        <p className="m-0 text-muted-foreground">{t.calendar.range(dayMonth(start), dayMonth(end))}</p>

        <nav className="ml-2 flex gap-1" aria-label={t.calendar.view}>
          <Link href={hrefWith(current, { view: "agenda" })} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "no-underline aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground")} aria-current={view === "agenda" ? "page" : undefined}>
            {t.calendar.agenda}
          </Link>
          <Link href={hrefWith(current, { view: "feed", day: undefined })} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "no-underline aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground")} aria-current={view === "feed" ? "page" : undefined}>
            {t.calendar.feed}
          </Link>
        </nav>

        <form className="ml-auto flex items-center gap-2">
          {view === "feed" && <input type="hidden" name="view" value="feed" />}
          <label className="flex items-center gap-2">
            {t.calendar.line}
            <select name="line" defaultValue={line?.id ?? ""} className={SELECT}>
              <option value="">{t.calendar.allLines}</option>
              {lines.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" variant="outline">
            {t.calendar.filter}
          </Button>
        </form>
      </header>

      {!account.isDemo && canDecide(user) && (
        <div className="mb-3">
          <PlanButton locale={getLocale()} handle={account.handle} />
        </div>
      )}

      <div className="flex items-start gap-6 max-[900px]:flex-col">
        {view === "agenda" ? (
          <Agenda
            start={start}
            times={times}
            posts={posts}
            current={current}
            selectedDay={day}
            dimmed={dimmed}
          />
        ) : (
          <div className="max-w-[34rem] flex-1">
            <Feed posts={posts} handle={account.handle} palette={paletteOf(account)} dimmed={dimmed} />
            {!account.isDemo && (
              <Suspense fallback={null}>
                <LiveFeed accountId={account.id} />
              </Suspense>
            )}
          </div>
        )}

        {view === "agenda" && day && (
          <DayDrawer
            day={day}
            posts={posts.filter((p) => dayKey(p.scheduledAt) === search.day)}
            times={times}
            handle={account.handle}
            closeHref={hrefWith(current, { day: undefined })}
          />
        )}
      </div>

      <footer aria-label={t.calendar.summary}>
        <ul className="m-0 mt-5 flex list-none flex-wrap gap-x-6 gap-y-2 p-0 [&>li]:flex [&>li]:items-center [&>li]:gap-2">
          {SUMMARY_ORDER.filter((s) => counts.get(s)).map((status) => (
            <li key={status}>
              <span className="inline-block w-5">
                <StatusStrip status={status} />
              </span>
              <span className="font-medium tabular-nums">{counts.get(status)}</span> {t.status[status]}
            </li>
          ))}
          <li>
            <span className="inline-block w-5">
              <StatusStrip status="empty" />
            </span>
            <span className="font-medium tabular-nums">{emptySlots}</span> {t.status.empty}
          </li>
        </ul>
      </footer>
    </main>
  );
}

function Agenda({
  start,
  times,
  posts,
  current,
  selectedDay,
  dimmed,
}: {
  start: Date;
  times: string[];
  posts: CalendarPost[];
  current: Search;
  selectedDay: Date | null;
  dimmed: (p: CalendarPost) => "true" | undefined;
}) {
  const t = getMessages();
  const weeks = buildWeeks(start, posts, CALENDAR_DAYS, times);
  const selectedKey = selectedDay ? dayKey(selectedDay) : null;

  return (
    <div className="overflow-x-auto">
      <table className="border-collapse text-sm tabular-nums [&_th]:text-left [&_th]:font-medium [&_th]:text-muted-foreground [&_thead_th]:px-1 [&_thead_th]:pb-2 [&_tbody_th]:pr-3 [&_tbody_th]:text-right [&_tbody_th]:whitespace-nowrap [&_td]:px-1 [&_td]:py-0.5">
        <thead>
          <tr>
            <td />
            {t.calendar.weekdays.map((d) => (
              <th key={d} scope="col">
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0].date.toISOString()}>
              <th scope="row">{dayMonth(week[0].date)}</th>
              {week.map((d) => {
                const key = dayKey(d.date);
                return (
                  <td key={key} data-selected={key === selectedKey ? "true" : undefined} className="data-selected:[&_a]:shadow-[inset_0_0_0_1.5px_var(--petrol)]">
                    {d.inRange && (
                      // Clicking a day opens the drawer with both of its posts.
                      <Link
                        href={hrefWith(current, { day: key })}
                        className="flex gap-1 rounded-md p-1 no-underline hover:bg-accent"
                        scroll={false}
                        title={dayMonth(d.date)}
                        aria-label={`${dayMonth(d.date)}: ${d.slots
                          .map((p) => (p ? t.status[p.status] : t.calendar.noPost))
                          .join(", ")}`}
                      >
                        {d.slots.map((post, i) =>
                          post ? (
                            <span key={i} className={cn("grid w-7 justify-items-center gap-0.5 rounded-[3px] pt-0.5 pb-[3px] [&>span:last-child]:w-full", DIMMABLE)} data-dimmed={dimmed(post)}>
                              <FormatGlyph format={post.format} />
                              <StatusStrip status={post.status} />
                            </span>
                          ) : (
                            <span key={i} className="grid w-7 justify-items-center gap-0.5 rounded-[3px] pt-0.5 pb-[3px] [&>span:last-child]:w-full">
                              <span className="text-muted-foreground" aria-hidden="true">
                                ·
                              </span>
                              <StatusStrip status="empty" />
                            </span>
                          ),
                        )}
                      </Link>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DayDrawer({
  day,
  posts,
  times,
  handle,
  closeHref,
}: {
  day: Date;
  posts: CalendarPost[];
  times: string[];
  handle: string;
  closeHref: string;
}) {
  const t = getMessages();
  return (
    <aside className="sticky top-20 w-72 shrink-0 rounded-lg border bg-card p-5 max-[900px]:static max-[900px]:w-full" aria-label={dayMonth(day)}>
      <div className="flex items-baseline justify-between">
        <h2 className="m-0 text-xl font-medium">{dayMonth(day)}</h2>
        <Link href={closeHref} scroll={false} className="text-sm underline underline-offset-4">
          {t.calendar.close}
        </Link>
      </div>
      {[...times, ...posts.map((p) => timeOf(p.scheduledAt)).filter((t) => !times.includes(t))].map((time) => {
        const post = posts.find((p) => timeOf(p.scheduledAt) === time);
        return (
          <section key={time} className="mt-4 border-t pt-4 [&_p]:mb-1.5 [&_p]:mt-0">
            {post ? (
              <>
                <p className="text-sm text-muted-foreground">
                  {slotLabel(post.scheduledAt)}, <span aria-hidden="true">{FORMAT_GLYPH[post.format]}</span>{" "}
                  {t.format[post.format]}
                </p>
                <p className="leading-tight font-medium">{post.hook ?? t.status.generating}</p>
                <p>
                  <StatusLabel status={post.status} />
                  {post.lineName && `, ${post.lineName}`}
                </p>
                <Link
                  className="text-sm font-medium underline underline-offset-4"
                  href={
                    post.status === "waiting"
                      ? `/accounts/${handle}/queue?post=${post.id}`
                      : `/accounts/${handle}/posts/${post.id}`
                  }
                >
                  {t.calendar.open}
                </Link>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                {time}, {t.calendar.noPost}
              </p>
            )}
          </section>
        );
      })}
    </aside>
  );
}

function Feed({
  posts,
  handle,
  palette,
  dimmed,
}: {
  posts: CalendarPost[];
  handle: string;
  palette: Palette;
  dimmed: (p: CalendarPost) => "true" | undefined;
}) {
  const t = getMessages();
  const ordered = [...posts].sort((a, b) => b.scheduledAt.getTime() - a.scheduledAt.getTime());
  if (ordered.length === 0) return <p>{t.calendar.feedEmpty}</p>;

  return (
    <div className="max-w-[34rem] flex-1">
      <p className="mb-2 text-muted-foreground">{t.calendar.feedTop}</p>
      <ol className="m-0 grid list-none grid-cols-3 gap-[3px] p-0 [&_a]:grid [&_a]:gap-[3px] [&_a]:no-underline">
        {ordered.map((post) => (
          <li key={post.id} data-dimmed={dimmed(post)} className={DIMMABLE}>
            <Link
              href={
                post.status === "waiting"
                  ? `/accounts/${handle}/queue?post=${post.id}`
                  : `/accounts/${handle}/posts/${post.id}`
              }
              aria-label={`${longSlotLabel(post.scheduledAt)}, ${t.status[post.status]}${
                post.hook ? `: ${post.hook}` : ""
              }`}
            >
              <PostCover palette={palette} hook={post.hook} format={post.format} size="tile" />
              <StatusStrip status={post.status} />
              <span className="mb-1.5 text-sm text-muted-foreground tabular-nums">
                <FormatGlyph format={post.format} /> {slotLabel(post.scheduledAt)}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * The posts already on the profile, under the planned ones, so the team sees
 * where the real feed meets the plan. Loads after the rest of the page.
 */
async function LiveFeed({ accountId }: { accountId: string }) {
  const connection = await getConnection(accountId);
  if (!connection) return null;
  const t = getMessages();

  let media: Awaited<ReturnType<ReturnType<typeof createGraph>["recentMedia"]>>;
  try {
    media = await createGraph().recentMedia(connection.igUserId, connection.token, 12);
  } catch {
    return <p className="mb-2 text-muted-foreground">{t.liveFeed.unavailable}</p>;
  }
  if (media.length === 0) return null;

  return (
    <section className="mt-6" aria-label={t.liveFeed.title}>
      <h2 className="m-0 mb-1 text-base font-medium">{t.liveFeed.title}</h2>
      <p className="mb-2 text-muted-foreground">{t.liveFeed.lead}</p>
      <ol className="m-0 grid list-none grid-cols-3 gap-[3px] p-0 [&_a]:grid [&_a]:gap-[3px] [&_a]:no-underline">
        {media.map((item) => {
          const src = item.media_type === "VIDEO" ? item.thumbnail_url : item.media_url;
          return (
            <li key={item.id}>
              <a href={item.permalink} target="_blank" rel="noreferrer">
                {src ? (
                  // eslint-disable-next-line @next/next/no-img-element -- remote Instagram CDN images
                  <img
                    src={src}
                    alt={item.caption?.slice(0, 120) ?? ""}
                    className="block aspect-[3/4] w-full bg-border object-cover"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                  />
                ) : (
                  <span className="block aspect-[3/4] w-full bg-border object-cover" />
                )}
                <StatusStrip status="published" />
                <span className="mb-1.5 text-sm text-muted-foreground tabular-nums">{slotLabel(new Date(item.timestamp))}</span>
              </a>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Data streams in behind the loading state, so navigation is never blocked. */
export default function CalendarPage({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<Search>;
}) {
  return (
    <Suspense fallback={<Loading />}>
      <CalendarPageContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
