import { describe, expect, it } from "vitest";

import { atTime, normalizeTime, parsePostTimes, timeOf } from "./post-times";

describe("post times", () => {
  it("normalizes common ways of writing a time", () => {
    expect(normalizeTime("9")).toBe("09:00");
    expect(normalizeTime("19h")).toBe("19:00");
    expect(normalizeTime("19h30")).toBe("19:30");
    expect(normalizeTime("7:5")).toBe("07:05");
    expect(normalizeTime("24:00")).toBeNull();
  });

  it("parses a list, sorted and without repeats", () => {
    expect(parsePostTimes("19:00, 12:00 12:00")).toEqual(["12:00", "19:00"]);
    expect(parsePostTimes("8; 13:30; 21h")).toEqual(["08:00", "13:30", "21:00"]);
  });

  it("refuses invalid entries, an empty list or more than 4 times", () => {
    expect(parsePostTimes("12:00, almoço")).toBeNull();
    expect(parsePostTimes("")).toBeNull();
    expect(parsePostTimes("8 10 12 14 16")).toBeNull();
  });

  it("converts between dates and times", () => {
    const date = atTime(new Date(2026, 11, 1), "08:05");
    expect(date).toEqual(new Date(2026, 11, 1, 8, 5));
    expect(timeOf(date)).toBe("08:05");
  });
});
