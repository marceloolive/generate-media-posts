/**
 * On-screen text of a Reels and when each line shows. The AI writes a script
 * with start times ("0:04"); the team then adjusts the times to the narration.
 */
export type Cue = { startMs: number; endMs: number; text: string };

/** The shortest a line can stay on screen. */
export const MIN_CUE_MS = 800;
/** Instagram accepts Reels from 3 seconds. */
export const MIN_TOTAL_MS = 3_000;
/** How long the last line stays when nothing else says so. */
const LAST_CUE_MS = 4_000;
/** Kept well under Instagram's 15-minute limit; Reels here are short. */
export const MAX_TOTAL_MS = 180_000;

/** "1:05" or "0:04.5" → milliseconds. Returns null when it is not a time. */
export function parseTimecode(value: string): number | null {
  const match = value.trim().match(/^(?:(\d+):)?(\d{1,2})(?:[.,](\d{1,3}))?$/);
  if (!match) return null;
  const minutes = Number(match[1] ?? 0);
  const seconds = Number(match[2]);
  if (seconds >= 60 && match[1] !== undefined) return null;
  const fraction = match[3] ? Number(match[3].padEnd(3, "0")) : 0;
  return (minutes * 60 + seconds) * 1000 + fraction;
}

/** Milliseconds → "0:04.5" (tenths only when needed). */
export function formatTimecode(ms: number) {
  const tenths = Math.round(ms / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = Math.floor((tenths % 600) / 10);
  const rest = tenths % 10;
  return `${minutes}:${String(seconds).padStart(2, "0")}${rest ? `.${rest}` : ""}`;
}

/**
 * Cues from the AI script. Each line lasts until the next one starts; the last
 * one lasts until `totalMs` (the narration length) or a few seconds.
 */
export function cuesFromScript(script: { at: string; line: string }[], totalMs?: number): Cue[] {
  const lines = script
    .map((s) => ({ startMs: parseTimecode(s.at), text: s.line.trim() }))
    .filter((s): s is { startMs: number; text: string } => s.startMs !== null && s.text !== "")
    .sort((a, b) => a.startMs - b.startMs);
  if (lines.length === 0) return [];
  lines[0].startMs = 0;
  return fitCues(
    lines.map((l, i) => ({
      startMs: l.startMs,
      endMs: lines[i + 1]?.startMs ?? l.startMs + LAST_CUE_MS,
      text: l.text,
    })),
    totalMs,
  );
}

/**
 * Makes cues playable: sorted, starting at 0, no gaps or overlaps, each at least
 * MIN_CUE_MS long, and, when the narration length is known, ending with it.
 */
export function fitCues(cues: Cue[], totalMs?: number): Cue[] {
  const sorted = cues
    .filter((c) => c.text.trim() !== "")
    .map((c) => ({ ...c, text: c.text.trim() }))
    .sort((a, b) => a.startMs - b.startMs);
  if (sorted.length === 0) return [];

  const fitted: Cue[] = [];
  let cursor = 0;
  for (const [i, cue] of sorted.entries()) {
    const startMs = i === 0 ? 0 : Math.max(cue.startMs, cursor);
    const nextStart = sorted[i + 1]?.startMs;
    let endMs = nextStart !== undefined ? Math.max(nextStart, startMs + MIN_CUE_MS) : cue.endMs;
    endMs = Math.max(endMs, startMs + MIN_CUE_MS);
    fitted.push({ startMs, endMs, text: cue.text });
    cursor = endMs;
  }

  const last = fitted[fitted.length - 1];
  const target = Math.min(Math.max(totalMs ?? last.endMs, MIN_TOTAL_MS), MAX_TOTAL_MS);
  last.endMs = Math.max(target, last.startMs + MIN_CUE_MS);
  return fitted;
}

export function totalDuration(cues: Cue[]) {
  return cues.length ? cues[cues.length - 1].endMs : 0;
}
