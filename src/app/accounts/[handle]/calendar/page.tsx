import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { FormatGlyph, StatusStrip } from "@/components/marks";
import { CALENDAR_DAYS, SLOT_HOURS, calendarStart } from "@/demo/generate";
import { getMessages } from "@/i18n/messages";
import { buildWeeks } from "@/lib/calendar";
import { dayMonth, slotLabel } from "@/lib/format";
import { getAccount, listCalendarPosts, type PostStatus } from "@/lib/queries";

import Loading from "../loading";
import styles from "./calendar.module.css";

const SUMMARY_ORDER: PostStatus[] = ["approved", "waiting", "rejected", "generating", "published"];

async function CalendarPageContent({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const account = await getAccount(handle);
  if (!account) notFound();

  const t = getMessages();
  const start = calendarStart(new Date());
  const end = new Date(start);
  end.setDate(end.getDate() + CALENDAR_DAYS - 1);

  const posts = await listCalendarPosts(account.id, start);
  const weeks = buildWeeks(start, posts);

  const counts = new Map<PostStatus, number>();
  for (const p of posts) counts.set(p.status, (counts.get(p.status) ?? 0) + 1);
  const emptySlots = CALENDAR_DAYS * SLOT_HOURS.length - posts.length;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>{t.calendar.title}</h1>
        <p>{t.calendar.range(dayMonth(start), dayMonth(end))}</p>
      </header>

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
                {week.map((day) => (
                  <td key={day.date.toISOString()} data-in-range={day.inRange}>
                    {day.inRange && (
                      <div className={styles.day}>
                        {day.slots.map((post, i) => {
                          if (!post) return <EmptySlot key={i} label={t.calendar.noPost} />;
                          const title = `${slotLabel(post.scheduledAt)}, ${t.status[post.status]}${
                            post.hook ? `: ${post.hook}` : ""
                          }`;
                          const marks = (
                            <>
                              <FormatGlyph format={post.format} />
                              <StatusStrip status={post.status} />
                            </>
                          );
                          // Posts waiting for a decision open in the queue.
                          return post.status === "waiting" ? (
                            <Link
                              key={i}
                              href={`/accounts/${account.handle}/queue?post=${post.id}`}
                              className={styles.slot}
                              title={title}
                            >
                              {marks}
                            </Link>
                          ) : (
                            <span key={i} className={styles.slot} title={title}>
                              {marks}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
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

function EmptySlot({ label }: { label: string }) {
  return (
    <span className={styles.slot} title={label}>
      <span className={styles.emptyGlyph} aria-hidden="true">
        ·
      </span>
      <StatusStrip status="empty" />
    </span>
  );
}

/** Data streams in behind the loading state, so navigation is never blocked. */
export default function CalendarPage({ params }: { params: Promise<{ handle: string }> }) {
  return (
    <Suspense fallback={<Loading />}>
      <CalendarPageContent params={params} />
    </Suspense>
  );
}
