import { describe, expect, it } from "vitest";
import { completionRate, habitStats, heatmapDays, monthGrid } from "./habit-detail-stats";

const everyDay = [0, 1, 2, 3, 4, 5, 6];

describe("habit detail statistics", () => {
  it("keeps yesterday's streak while today is still unfinished", () => {
    const stats = habitStats({
      createdAt: "2026-10-10T09:00:00Z",
      weekdays: everyDay,
      completedDates: new Set(["2026-10-13", "2026-10-14", "2026-10-15"]),
      today: "2026-10-16",
    });
    expect(stats.currentStreak).toBe(3);
    expect(stats.bestStreak).toBe(3);
  });

  it("skips days outside the habit schedule when calculating streaks", () => {
    const stats = habitStats({
      createdAt: "2026-10-01T09:00:00Z",
      weekdays: [1, 3, 5],
      completedDates: new Set(["2026-10-09", "2026-10-12", "2026-10-14", "2026-10-16"]),
      today: "2026-10-16",
    });
    expect(stats.currentStreak).toBe(4);
    expect(stats.bestStreak).toBe(4);
  });

  it("calculates rate only from scheduled days", () => {
    const input = {
      createdAt: "2026-10-12T09:00:00Z",
      weekdays: [1, 3, 5],
      completedDates: new Set(["2026-10-12", "2026-10-16"]),
      today: "2026-10-16",
    };
    expect(completionRate(input)).toBeCloseTo(2 / 3);
  });

  it("builds a Monday-aligned twenty-week heatmap", () => {
    const days = heatmapDays("2026-10-16", 20);
    expect(days).toHaveLength(140);
    expect(days[0]).toBe("2026-06-01");
    expect(days.at(-1)).toBe("2026-10-18");
  });

  it("builds a Monday-first month grid", () => {
    const days = monthGrid("2026-10");
    expect(days.slice(0, 3)).toEqual([null, null, null]);
    expect(days[3]).toBe("2026-10-01");
    expect(days.at(-1)).toBe("2026-10-31");
  });
});
