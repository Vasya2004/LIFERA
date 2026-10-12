import { describe, expect, it } from "vitest";
import { goalProgress, isOverdue } from "./goals-progress";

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
