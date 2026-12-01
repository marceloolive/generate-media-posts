import { CALENDAR_DAYS, SLOT_HOURS } from "@/demo/generate";

export type CalendarDay<T> = {
  date: Date;
  inRange: boolean;
  /** One entry per daily slot; null when nothing is planned for it. */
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
): CalendarDay<T>[][] {
  const end = new Date(start);
  end.setDate(end.getDate() + days);

  const bySlot = new Map<string, T>();
  for (const post of posts) {
    const slot = SLOT_HOURS.indexOf(post.scheduledAt.getHours() as (typeof SLOT_HOURS)[number]);
    if (slot !== -1) bySlot.set(`${dayKey(post.scheduledAt)}#${slot}`, post);
  }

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
        slots: SLOT_HOURS.map((_, slot) =>
          inRange ? (bySlot.get(`${dayKey(date)}#${slot}`) ?? null) : null,
        ),
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);
  }
  return weeks;
}
