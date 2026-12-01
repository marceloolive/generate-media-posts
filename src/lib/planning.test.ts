import { describe, expect, it } from "vitest";

import { planSlots } from "./planning";

const windowStart = new Date(2026, 11, 1);

describe("planSlots", () => {
  it("fills both daily slots for the whole window when nothing exists", () => {
    const slots = planSlots({ now: new Date(2026, 10, 30), windowStart, taken: new Set(), lineCount: 3 });
    expect(slots).toHaveLength(180);
    expect(slots[0].scheduledAt).toEqual(new Date(2026, 11, 1, 12));
    expect(slots[1].scheduledAt).toEqual(new Date(2026, 11, 1, 19));
  });

  it("skips slots in the past and slots that already have a post", () => {
    const taken = new Set([new Date(2026, 11, 2, 12).getTime()]);
    const slots = planSlots({
      now: new Date(2026, 11, 1, 15),
      windowStart,
      taken,
      lineCount: 1,
      days: 2,
    });
    expect(slots.map((s) => s.scheduledAt)).toEqual([
      new Date(2026, 11, 1, 19),
      new Date(2026, 11, 2, 19),
    ]);
  });

  it("rotates formats and content lines so neighbours differ", () => {
    const slots = planSlots({ now: new Date(2026, 10, 30), windowStart, taken: new Set(), lineCount: 2, days: 3 });
    expect(slots.map((s) => s.format)).toEqual(["carousel", "image", "carousel", "reels", "image", "carousel"]);
    expect(slots.map((s) => s.lineIndex)).toEqual([0, 1, 0, 1, 0, 1]);
  });

  it("leaves the content line empty when the account has none", () => {
    const [slot] = planSlots({ now: new Date(2026, 10, 30), windowStart, taken: new Set(), lineCount: 0, days: 1 });
    expect(slot.lineIndex).toBeNull();
  });
});

describe("planSlots with the account's own times", () => {
  it("uses the given times, with minutes", () => {
    const slots = planSlots({
      now: new Date(2026, 10, 30),
      windowStart,
      taken: new Set(),
      lineCount: 1,
      days: 1,
      times: ["08:30", "13:00", "20:15"],
    });
    expect(slots.map((s) => s.scheduledAt)).toEqual([
      new Date(2026, 11, 1, 8, 30),
      new Date(2026, 11, 1, 13, 0),
      new Date(2026, 11, 1, 20, 15),
    ]);
  });
});
