import { CALENDAR_DAYS } from "@/demo/generate";

import { DEFAULT_POST_TIMES, timeOf } from "./post-times";

export type CalendarDay<T> = {
  date: Date;
  inRange: boolean;
  /**
   * One entry per posting time of the account (null when nothing is planned),
   * plus any post at another time, for example from before the times changed.
   */
  slots: (T | null)[];
};

/** Local date as YYYY-MM-DD, used in URLs and to group posts by day. */
export function dayKey(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Reads a YYYY-MM-DD value from a URL. Returns null when it is not a real date. */
export function parseDayKey(value: string | undefined): Date | null {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const date = new Date(+match[1], +match[2] - 1, +match[3]);
  return dayKey(date) === value ? date : null;
}

/**
 * Lays out the calendar window as weeks that start on Monday.
 * Days before the window start or after its end are kept as padding, out of range.
 */
export function buildWeeks<T extends { scheduledAt: Date }>(
  start: Date,
  posts: T[],
  days = CALENDAR_DAYS,
  times: string[] = DEFAULT_POST_TIMES,
): CalendarDay<T>[][] {
  const end = new Date(start);
  end.setDate(end.getDate() + days);

  const byDay = new Map<string, T[]>();
  for (const post of posts) {
    const key = dayKey(post.scheduledAt);
    byDay.set(key, [...(byDay.get(key) ?? []), post]);
  }
  const slotsFor = (date: Date): (T | null)[] => {
    const dayPosts = [...(byDay.get(dayKey(date)) ?? [])].sort(
      (a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime(),
    );
    const slots: (T | null)[] = times.map((time) => {
      const index = dayPosts.findIndex((p) => timeOf(p.scheduledAt) === time);
      return index === -1 ? null : dayPosts.splice(index, 1)[0];
    });
    return [...slots, ...dayPosts];
  };

  const first = new Date(start);
  first.setHours(0, 0, 0, 0);
  // getDay(): Sunday = 0. Move back to Monday.
  first.setDate(first.getDate() - ((first.getDay() + 6) % 7));

  const weeks: CalendarDay<T>[][] = [];
  const cursor = new Date(first);
  while (cursor < end) {
    const week: CalendarDay<T>[] = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date(cursor);
      const inRange = date >= start && date < end;
      week.push({
        date,
        inRange,
        slots: inRange ? slotsFor(date) : times.map(() => null),
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);
  }
  return weeks;
}
