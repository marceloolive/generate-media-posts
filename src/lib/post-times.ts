/** Default daily posting times, as in the original brief: two posts a day. */
export const DEFAULT_POST_TIMES = ["12:00", "19:00"];
export const MAX_POST_TIMES = 4;

/** "9:5" → "09:05". Null when it is not a time of day. */
export function normalizeTime(value: string): string | null {
  const match = value.trim().match(/^(\d{1,2})(?:[:h.](\d{1,2})?)?$/i);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2] ?? 0);
  if (hours > 23 || minutes > 59) return null;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/**
 * Reads times typed as "12:00, 19:00" (or "12h 19h"). Returns them sorted and
 * without repeats, or null when any entry is not a time or there are too many.
 */
export function parsePostTimes(text: string): string[] | null {
  const parts = text.split(/[,;\s]+/).filter(Boolean);
  if (parts.length === 0 || parts.length > MAX_POST_TIMES) return null;
  const times = parts.map(normalizeTime);
  if (times.some((t) => t === null)) return null;
  return [...new Set(times as string[])].sort();
}

/** "HH:MM" of a date, in the server's local time. */
export function timeOf(date: Date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

/** The date at `time` on the same day as `day`. */
export function atTime(day: Date, time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  const result = new Date(day);
  result.setHours(hours, minutes, 0, 0);
  return result;
}
