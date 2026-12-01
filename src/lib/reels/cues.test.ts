import { describe, expect, it } from "vitest";

import { cuesFromScript, fitCues, formatTimecode, parseTimecode, totalDuration } from "./cues";

describe("timecodes", () => {
  it("parses minutes, seconds and tenths", () => {
    expect(parseTimecode("0:04")).toBe(4000);
    expect(parseTimecode("1:05")).toBe(65000);
    expect(parseTimecode("0:04.5")).toBe(4500);
    expect(parseTimecode("12")).toBe(12000);
    expect(parseTimecode("abc")).toBeNull();
    expect(parseTimecode("0:75")).toBeNull();
  });

  it("formats back", () => {
    expect(formatTimecode(4000)).toBe("0:04");
    expect(formatTimecode(65500)).toBe("1:05.5");
  });
});

describe("cuesFromScript", () => {
  const script = [
    { at: "0:00", line: "Gancho" },
    { at: "0:04", line: "Segunda" },
    { at: "0:15", line: "Terceira" },
  ];

  it("makes each line last until the next one", () => {
    expect(cuesFromScript(script)).toEqual([
      { startMs: 0, endMs: 4000, text: "Gancho" },
      { startMs: 4000, endMs: 15000, text: "Segunda" },
      { startMs: 15000, endMs: 19000, text: "Terceira" },
    ]);
  });

  it("stretches the last line to the narration length", () => {
    expect(totalDuration(cuesFromScript(script, 31000))).toBe(31000);
  });

  it("skips lines without a valid time or text", () => {
    expect(cuesFromScript([{ at: "?", line: "x" }, { at: "0:02", line: " " }])).toEqual([]);
  });
});

describe("fitCues", () => {
  it("removes overlaps and enforces a minimum length", () => {
    const fitted = fitCues([
      { startMs: 500, endMs: 900, text: "a" },
      { startMs: 600, endMs: 5000, text: "b" },
    ]);
    expect(fitted[0]).toEqual({ startMs: 0, endMs: 800, text: "a" });
    expect(fitted[1].startMs).toBe(800);
  });

  it("never produces a video shorter than 3 seconds", () => {
    expect(totalDuration(fitCues([{ startMs: 0, endMs: 1000, text: "a" }]))).toBe(3000);
  });
});
