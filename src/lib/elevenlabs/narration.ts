import { fitCues, type Cue } from "@/lib/reels/cues";

import type { Alignment } from "./client";

/** Between lines, so the voice pauses briefly where the on-screen text changes. */
export const LINE_SEPARATOR = "\n\n";
/** How long the last line stays after the voice stops. */
const TAIL_MS = 600;

/** The text sent to the voice: each line of the script, in order. */
export function narrationText(lines: string[]) {
  return lines
    .map((l) => l.trim())
    .filter(Boolean)
    .join(LINE_SEPARATOR);
}

/**
 * Turns the character timing returned with the speech into cues: each line
 * appears when the voice starts saying it, and stays until the next one.
 */
export function cuesFromAlignment(lines: string[], alignment: Alignment, audioMs?: number): Cue[] {
  const clean = lines.map((l) => l.trim()).filter(Boolean);
  const text = narrationText(clean);
  const spoken = alignment.characters.join("");
  // The alignment follows the text sent; if it does not, timing cannot be trusted.
  if (spoken !== text) return [];

  const starts = alignment.character_start_times_seconds;
  const ends = alignment.character_end_times_seconds;
  let offset = 0;
  const cues: Cue[] = clean.map((line) => {
    const startMs = Math.round((starts[offset] ?? 0) * 1000);
    offset += line.length + LINE_SEPARATOR.length;
    return { startMs, endMs: startMs, text: line };
  });

  const voiceEndMs = Math.round((ends[ends.length - 1] ?? 0) * 1000) + TAIL_MS;
  const withEnds = cues.map((c, i) => ({ ...c, endMs: cues[i + 1]?.startMs ?? voiceEndMs }));
  return fitCues(withEnds, Math.max(audioMs ?? 0, voiceEndMs));
}
