import { describe, expect, it } from "vitest";
import { dailySeries, latestRecovery, mealTotals, sleepScore, strainScore } from "./health-scores";

describe("health scores", () => {
  it("prefers Apple Health when a day has duplicate sources", () => {
    const series = dailySeries([
      { day: "2026-10-12", metric: "sleep_hours", value: 6, source: "app" },
      { day: "2026-10-12", metric: "sleep_hours", value: 7.5, source: "apple_health" },
    ], "sleep_hours");
    expect(series.get("2026-10-12")).toBe(7.5);
  });

  it("reads legacy mindfulness rows but prefers the canonical HealthKit key", () => {
    const series = dailySeries([
      { day: "2026-10-12", metric: "mindfulness_minutes", value: 8, source: "app" },
      { day: "2026-10-12", metric: "mindful_min", value: 12, source: "apple_health" },
      { day: "2026-10-13", metric: "mindfulness_minutes", value: 5, source: "app" },
    ], "mindful_min");
    expect(series.get("2026-10-12")).toBe(12);
    expect(series.get("2026-10-13")).toBe(5);
  });

  it("keeps scores and totals predictable", () => {
    expect(sleepScore(8)).toBe(100);
    expect(strainScore([{ performed_on: "2026-10-12", duration_min: 60, avg_hr: null, rpe: 5 }]))
      .toBeGreaterThan(0);
    expect(mealTotals([{ kcal: 400.4, protein_g: 30.2, fat_g: null, carbs_g: 50.2 }]))
      .toEqual({ kcal: 400, protein: 30, fat: 0, carbs: 50 });
  });
});

describe("latestRecovery", () => {
  const day = (offset: number) => `2026-10-${String(12 - offset).padStart(2, "0")}`;
  const history = (metric: string, value: number, days = 6) =>
    Array.from({ length: days }, (_, i) => ({ day: day(i + 1), metric, value }));

  it("нет пульса и вариабельности — нет оценки", () => {
    expect(latestRecovery([])).toBeNull();
    expect(latestRecovery([{ day: day(0), metric: "sleep_hours", value: 8 }])).toBeNull();
  });

  it("нет личной нормы (мало прошлых дней) — нет оценки", () => {
    const rows = [{ day: day(0), metric: "hrv", value: 60 }, { day: day(0), metric: "resting_hr", value: 55 }];
    expect(latestRecovery(rows)).toBeNull();
  });

  it("значения на уровне нормы дают оценку около 70", () => {
    const rows = [
      ...history("hrv", 60),
      ...history("resting_hr", 55),
      { day: day(0), metric: "hrv", value: 60 },
      { day: day(0), metric: "resting_hr", value: 55 },
    ];
    const score = latestRecovery(rows);
    expect(score).not.toBeNull();
    expect(score as number).toBeGreaterThanOrEqual(60);
    expect(score as number).toBeLessThanOrEqual(80);
  });

  it("хуже нормы — ниже, лучше нормы — выше", () => {
    const base = [...history("hrv", 60), ...history("resting_hr", 55)];
    const worse = latestRecovery([...base, { day: day(0), metric: "hrv", value: 40 }, { day: day(0), metric: "resting_hr", value: 62 }]);
    const better = latestRecovery([...base, { day: day(0), metric: "hrv", value: 80 }, { day: day(0), metric: "resting_hr", value: 50 }]);
    expect(worse as number).toBeLessThan(better as number);
  });
});
