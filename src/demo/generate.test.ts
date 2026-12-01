import { describe, expect, it } from "vitest";

import { demoAccounts } from "./content";
import { CALENDAR_DAYS, SLOT_HOURS, calendarStart, generateDemoPosts } from "./generate";

const start = calendarStart(new Date(2026, 11, 4, 15, 30));

describe("calendarStart", () => {
  it("starts at midnight, three days before today", () => {
    expect(start).toEqual(new Date(2026, 11, 1, 0, 0, 0, 0));
  });
});

describe("generateDemoPosts", () => {
  const posts = generateDemoPosts(demoAccounts[0], 0, start);

  it("is deterministic", () => {
    expect(generateDemoPosts(demoAccounts[0], 0, start)).toEqual(posts);
  });

  it("places posts only in the daily slots inside the 90-day window", () => {
    const end = new Date(start);
    end.setDate(end.getDate() + CALENDAR_DAYS);
    for (const post of posts) {
      expect(post.scheduledAt >= start && post.scheduledAt < end).toBe(true);
      expect(SLOT_HOURS).toContain(post.scheduledAt.getHours());
    }
    const keys = posts.map((p) => p.scheduledAt.getTime());
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("covers every status the interface shows", () => {
    const statuses = new Set(posts.map((p) => p.status));
    expect([...statuses].sort()).toEqual(
      ["approved", "generating", "published", "rejected", "waiting"].sort(),
    );
  });

  it("gives every reviewable post a current version", () => {
    for (const post of posts) {
      if (post.status === "generating") continue;
      expect(post.versions.length).toBeGreaterThan(0);
      const latest = post.versions.at(-1)!;
      expect(latest.version).toBe(post.versions.length);
    }
  });

  it("records a rejection review on every rejected post", () => {
    for (const post of posts.filter((p) => p.status === "rejected")) {
      expect(post.versions.at(-1)?.review?.decision).toBe("rejected");
    }
  });

  it("adds Reels stages only to Reels", () => {
    for (const post of posts) {
      expect(Boolean(post.reelsStages)).toBe(post.format === "reels");
    }
  });
});
