import { describe, expect, it } from "vitest";
import { dailyQuests, goalFocus, whoopMetric } from "./home-command";

describe("daily command center", () => {
  it("shows only scheduled habits with incomplete actions first and counts duplicate logs only once", () => {
    const habits = [{ id: "a", weekdays: [1] }, { id: "b", weekdays: [1] }, { id: "c", weekdays: [2] }];
    expect(dailyQuests(habits, ["a", "a"], "2026-12-21")).toEqual([
      { id: "b", weekdays: [1], completed: false },
      { id: "a", weekdays: [1], completed: true },
    ]);
  });

  it("shows the next unfinished step and real goal progress", () => {
    const goal = { id: "g", title: "Learn", status: "active", target_date: "2026-12-20", start_value: null, current_value: null, target_value: null };
    const steps = [{ goal_id: "g", title: "First", sort_order: 0, done_on: "2026-12-19" }, { goal_id: "g", title: "Second", sort_order: 1, done_on: null }];
    expect(goalFocus([goal, { ...goal, status: "achieved" }], steps, "2026-12-21")).toMatchObject([{ percent: 50, overdue: true, next: "Second" }]);
  });

  it("ignores unscored and nap records while retaining a valid zero", () => {
    const sleep = (date: string, payload: { nap?: boolean; score_state?: string; score?: Record<string, unknown> }) => ({ kind: "sleep", occurred_at: date, payload });
    expect(whoopMetric([
      sleep("2026-12-23", { nap: true, score: { sleep_performance_percentage: 90 } }),
      sleep("2026-12-22", { score_state: "PENDING_SCORE" }),
      sleep("2026-12-21", { score_state: "SCORED", score: { sleep_performance_percentage: 0 } }),
    ], "sleep", "sleep_performance_percentage", 100)).toEqual({ value: 0, date: "2026-12-21" });
  });
});
