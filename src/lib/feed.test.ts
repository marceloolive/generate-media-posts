import { describe, expect, it } from "vitest";

import { feedWindow } from "./feed";

const posts = Array.from({ length: 12 }, (_, i) => ({
  id: `p${i}`,
  scheduledAt: new Date(2026, 11, 1 + i),
}));

describe("feedWindow", () => {
  it("orders the grid newest first, like the profile", () => {
    const window = feedWindow(posts, "p11");
    expect(window[0].id).toBe("p11");
  });

  it("returns three rows that include the selected post", () => {
    const window = feedWindow(posts, "p5");
    expect(window).toHaveLength(9);
    expect(window.map((p) => p.id)).toContain("p5");
  });

  it("does not run past the oldest post", () => {
    const window = feedWindow(posts, "p0");
    expect(window.at(-1)?.id).toBe("p0");
    expect(window).toHaveLength(9);
  });

  it("returns nothing for an unknown post", () => {
    expect(feedWindow(posts, "missing")).toEqual([]);
  });
});
