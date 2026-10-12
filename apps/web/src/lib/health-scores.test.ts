import { describe, expect, it } from "vitest";
import { dailySeries, mealTotals, sleepScore, strainScore } from "./health-scores";

describe("health scores", () => {
  it("prefers Apple Health when a day has duplicate sources", () => {
    const series = dailySeries([
      { day: "2026-10-12", metric: "sleep_hours", value: 6, source: "app" },
      { day: "2026-10-12", metric: "sleep_hours", value: 7.5, source: "apple_health" },
    ], "sleep_hours");
    expect(series.get("2026-10-12")).toBe(7.5);
  });

  it("keeps scores and totals predictable", () => {
    expect(sleepScore(8)).toBe(100);
    expect(strainScore([{ performed_on: "2026-10-12", duration_min: 60, avg_hr: null, rpe: 5 }]))
      .toBeGreaterThan(0);
    expect(mealTotals([{ kcal: 400.4, protein_g: 30.2, fat_g: null, carbs_g: 50.2 }]))
      .toEqual({ kcal: 400, protein: 30, fat: 0, carbs: 50 });
  });
});
