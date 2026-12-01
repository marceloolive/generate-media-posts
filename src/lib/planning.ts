import { CALENDAR_DAYS } from "@/demo/generate";

import type { Format } from "./ai/prompt";
import { DEFAULT_POST_TIMES, atTime } from "./post-times";

/** The weekly mix: mostly carousels and images, a Reels every few posts. */
const FORMAT_CYCLE: Format[] = ["carousel", "image", "carousel", "reels", "image"];

export type PlannedSlot = { scheduledAt: Date; format: Format; lineIndex: number | null };

/**
 * Lists the empty slots to fill, from `now` to the end of the calendar window.
 * Formats and content lines rotate so neighbours differ, continuing from
 * `alreadyPlanned` so a second run does not restart the rotation.
 */
export function planSlots({
  now,
  windowStart,
  taken,
  lineCount,
  alreadyPlanned = 0,
  days = CALENDAR_DAYS,
  times = DEFAULT_POST_TIMES,
}: {
  now: Date;
  windowStart: Date;
  /** Times (ms) of slots that already have a post. */
  taken: Set<number>;
  lineCount: number;
  alreadyPlanned?: number;
  days?: number;
  /** The account's daily posting times, "HH:MM". */
  times?: string[];
}): PlannedSlot[] {
  const slots: PlannedSlot[] = [];
  let n = alreadyPlanned;
  for (let day = 0; day < days; day++) {
    for (const time of times) {
      const date = new Date(windowStart);
      date.setDate(windowStart.getDate() + day);
      const at = atTime(date, time);
      if (at <= now || taken.has(at.getTime())) continue;
      slots.push({
        scheduledAt: at,
        format: FORMAT_CYCLE[n % FORMAT_CYCLE.length],
        lineIndex: lineCount > 0 ? n % lineCount : null,
      });
      n++;
    }
  }
  return slots;
}
