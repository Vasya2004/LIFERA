import { describe, expect, it } from "vitest";
import { goalProgress, goalsSummary, isOverdue } from "./goals-progress";

describe("goal progress", () => {
  it("supports goals that move down to a target", () => {
    expect(goalProgress({ status: "active", start_value: 80, current_value: 76, target_value: 72 }, []))
      .toEqual({ percent: 50, basis: "number" });
  });

  it("falls back to completed steps", () => {
    expect(goalProgress(
      { status: "active", start_value: null, current_value: null, target_value: null },
      [{ done_on: "2026-10-01" }, { done_on: null }],
    )).toEqual({ percent: 50, basis: "steps" });
  });

  it("marks only active goals as overdue", () => {
    expect(isOverdue({ status: "active", target_date: "2026-10-11" }, "2026-10-12")).toBe(true);
    expect(isOverdue({ status: "achieved", target_date: "2026-10-11" }, "2026-10-12")).toBe(false);
  });
});

describe("goals summary", () => {
  const base = { start_value: null, current_value: null, target_value: null, target_date: null };

  it("averages only active goals that have progress and finds the nearest future deadline", () => {
    const goals = [
      { ...base, id: "a", title: "Вес", status: "active", start_value: 78, current_value: 75, target_value: 72, target_date: "2026-06-01" },
      { ...base, id: "b", title: "Бег", status: "active", target_date: "2026-10-25" },
      { ...base, id: "c", title: "Без прогресса", status: "active" },
      { ...base, id: "d", title: "Старая", status: "achieved", target_date: "2026-10-14" },
      { ...base, id: "e", title: "Просрочена", status: "active", target_date: "2026-09-01" },
    ];
    const steps = [
      { goal_id: "b", done_on: "2026-10-01" },
      { goal_id: "b", done_on: null },
    ];
    const summary = goalsSummary(goals, steps, "2026-10-13");
    expect(summary.active).toBe(4);
    expect(summary.averagePercent).toBe(50);
    expect(summary.nearest).toEqual({ title: "Бег", date: "2026-10-25", daysLeft: 12 });
  });

  it("returns nulls when there is nothing to count", () => {
    expect(goalsSummary([], [], "2026-10-13")).toEqual({ active: 0, averagePercent: null, nearest: null });
  });
});
