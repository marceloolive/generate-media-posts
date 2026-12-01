import { describe, expect, it } from "vitest";

import { buildWeeks, dayKey, parseDayKey } from "./calendar";

// Tuesday, December 1, 2026.
const start = new Date(2026, 11, 1);

describe("buildWeeks", () => {
  it("starts on the Monday before the window and pads with out-of-range days", () => {
    const weeks = buildWeeks(start, []);
    expect(weeks[0][0].date).toEqual(new Date(2026, 10, 30));
    expect(weeks[0][0].inRange).toBe(false);
    expect(weeks[0][1].inRange).toBe(true);
  });

  it("fits 90 days into 13 or 14 full weeks", () => {
    const weeks = buildWeeks(start, []);
    expect(weeks.length).toBeGreaterThanOrEqual(13);
    expect(weeks.length).toBeLessThanOrEqual(14);
    expect(weeks.flat().filter((d) => d.inRange)).toHaveLength(90);
  });

  it("puts each post in its day and slot", () => {
    const post = { scheduledAt: new Date(2026, 11, 3, 19) };
    const weeks = buildWeeks(start, [post]);
    const thursday = weeks[0][3];
    expect(thursday.date).toEqual(new Date(2026, 11, 3));
    expect(thursday.slots).toEqual([null, post]);
  });
});

describe("dayKey and parseDayKey", () => {
  it("round-trips a local date", () => {
    const date = new Date(2026, 0, 5);
    expect(dayKey(date)).toBe("2026-01-05");
    expect(parseDayKey("2026-01-05")).toEqual(date);
  });

  it("rejects values that are not real dates", () => {
    expect(parseDayKey("2026-02-30")).toBeNull();
    expect(parseDayKey("tomorrow")).toBeNull();
    expect(parseDayKey(undefined)).toBeNull();
  });
});

describe("buildWeeks with the account's own times", () => {
  it("shows one slot per time and keeps posts at other times", () => {
    const atNine = { scheduledAt: new Date(2026, 11, 2, 9) };
    const atOldTime = { scheduledAt: new Date(2026, 11, 2, 19) };
    const weeks = buildWeeks(start, [atNine, atOldTime], 90, ["09:00", "15:00"]);
    const wednesday = weeks[0][2];
    expect(wednesday.slots).toEqual([atNine, null, atOldTime]);
  });
});
