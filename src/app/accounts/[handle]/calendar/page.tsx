import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { FORMAT_GLYPH, FormatGlyph, StatusLabel, StatusStrip } from "@/components/marks";
import { PostCover, paletteOf, type Palette } from "@/components/post-cover";
import { CALENDAR_DAYS, calendarStart } from "@/demo/generate";
import { PlanButton } from "@/components/generation-buttons";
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
import styles from "./calendar.module.css";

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
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>{t.calendar.title}</h1>
        <p>{t.calendar.range(dayMonth(start), dayMonth(end))}</p>

        <nav className={styles.views} aria-label={t.calendar.view}>
          <Link href={hrefWith(current, { view: "agenda" })} aria-current={view === "agenda" ? "page" : undefined}>
            {t.calendar.agenda}
          </Link>
          <Link href={hrefWith(current, { view: "feed", day: undefined })} aria-current={view === "feed" ? "page" : undefined}>
            {t.calendar.feed}
          </Link>
        </nav>

        <form className={styles.lineFilter}>
          {view === "feed" && <input type="hidden" name="view" value="feed" />}
          <label>
            {t.calendar.line}{" "}
            <select name="line" defaultValue={line?.id ?? ""}>
              <option value="">{t.calendar.allLines}</option>
              {lines.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          <button type="submit">{t.calendar.filter}</button>
        </form>
      </header>

      {!account.isDemo && canDecide(user) && (
        <div className={styles.plan}>
          <PlanButton locale={getLocale()} handle={account.handle} />
        </div>
      )}

      <div className={styles.layout}>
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
          <div className={styles.feedColumn}>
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

      <footer className={styles.summary} aria-label={t.calendar.summary}>
        <ul>
          {SUMMARY_ORDER.filter((s) => counts.get(s)).map((status) => (
            <li key={status}>
              <span className={styles.summaryStrip}>
                <StatusStrip status={status} />
              </span>
              <span className={styles.summaryNumber}>{counts.get(status)}</span> {t.status[status]}
            </li>
          ))}
          <li>
            <span className={styles.summaryStrip}>
              <StatusStrip status="empty" />
            </span>
            <span className={styles.summaryNumber}>{emptySlots}</span> {t.status.empty}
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
    <div className={styles.scroller}>
      <table className={styles.grid}>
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
                  <td key={key} data-selected={key === selectedKey ? "true" : undefined}>
                    {d.inRange && (
                      // Clicking a day opens the drawer with both of its posts.
                      <Link
                        href={hrefWith(current, { day: key })}
                        className={styles.day}
                        scroll={false}
                        title={dayMonth(d.date)}
                        aria-label={`${dayMonth(d.date)}: ${d.slots
                          .map((p) => (p ? t.status[p.status] : t.calendar.noPost))
                          .join(", ")}`}
                      >
                        {d.slots.map((post, i) =>
                          post ? (
                            <span key={i} className={styles.slot} data-dimmed={dimmed(post)}>
                              <FormatGlyph format={post.format} />
                              <StatusStrip status={post.status} />
                            </span>
                          ) : (
                            <span key={i} className={styles.slot}>
                              <span className={styles.emptyGlyph} aria-hidden="true">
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
    <aside className={styles.drawer} aria-label={dayMonth(day)}>
      <div className={styles.drawerHeader}>
        <h2>{dayMonth(day)}</h2>
        <Link href={closeHref} scroll={false}>
          {t.calendar.close}
        </Link>
      </div>
      {[...times, ...posts.map((p) => timeOf(p.scheduledAt)).filter((t) => !times.includes(t))].map((time) => {
        const post = posts.find((p) => timeOf(p.scheduledAt) === time);
        return (
          <section key={time} className={styles.drawerSlot}>
            {post ? (
              <>
                <p className={styles.drawerMeta}>
                  {slotLabel(post.scheduledAt)}, <span aria-hidden="true">{FORMAT_GLYPH[post.format]}</span>{" "}
                  {t.format[post.format]}
                </p>
                <p className={styles.drawerHook}>{post.hook ?? t.status.generating}</p>
                <p>
                  <StatusLabel status={post.status} />
                  {post.lineName && `, ${post.lineName}`}
                </p>
                <Link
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
              <p className={styles.drawerMeta}>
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
    <div className={styles.feedArea}>
      <p className={styles.feedNote}>{t.calendar.feedTop}</p>
      <ol className={styles.feed}>
        {ordered.map((post) => (
          <li key={post.id} data-dimmed={dimmed(post)}>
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
              <span className={styles.feedDate}>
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
    return <p className={styles.feedNote}>{t.liveFeed.unavailable}</p>;
  }
  if (media.length === 0) return null;

  return (
    <section className={styles.liveFeed} aria-label={t.liveFeed.title}>
      <h2>{t.liveFeed.title}</h2>
      <p className={styles.feedNote}>{t.liveFeed.lead}</p>
      <ol className={styles.feed}>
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
                    className={styles.liveTile}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                  />
                ) : (
                  <span className={styles.liveTile} />
                )}
                <StatusStrip status="published" />
                <span className={styles.feedDate}>{slotLabel(new Date(item.timestamp))}</span>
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
