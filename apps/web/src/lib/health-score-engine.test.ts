import { describe, expect, it } from "vitest";
import {
  healthAgeResult,
  loadForDay,
  rawWorkoutLoad,
  recoveryForDay,
  robustBaseline,
  type HealthScoreResult,
} from "./health-score-engine";
import type { HealthProfile } from "./health-domain";

const today = "2026-10-19";
const day = (offset: number) => new Date(Date.parse(`${today}T00:00:00Z`) - offset * 86_400_000).toISOString().slice(0, 10);

function recoveryHistory(days = 28) {
  return Array.from({ length: days }, (_, index) => index + 1).flatMap((offset) => [
    { day: day(offset), metric: "hrv", value: 60, source: "apple_health" },
    { day: day(offset), metric: "resting_hr", value: 55, source: "apple_health" },
  ]);
}

describe("health score engine", () => {
  it("uses a robust baseline that is not pulled by one outlier", () => {
    expect(robustBaseline([49, 50, 50, 51, 500]).median).toBe(50);
    expect(robustBaseline([49, 50, 50, 51, 500]).mad).toBe(1);
  });

  it("does not calculate recovery before seven paired baseline days", () => {
    const result = recoveryForDay([
      ...recoveryHistory(6),
      { day: today, metric: "hrv", value: 62 },
      { day: today, metric: "resting_hr", value: 54 },
    ], today);
    expect(result.value).toBeNull();
    expect(result.status).toBe("insufficient");
    expect(result.missing).toContain("1 дн. для личной нормы");
  });

  it("uses sleep only from the same wake day and reports confidence", () => {
    const base = [
      ...recoveryHistory(),
      { day: today, metric: "hrv", value: 66 },
      { day: today, metric: "resting_hr", value: 53 },
      { day: day(1), metric: "sleep_hours", value: 8 },
    ];
    const withoutTodaySleep = recoveryForDay(base, today);
    const withTodaySleep = recoveryForDay([...base, { day: today, metric: "sleep_hours", value: 8 }], today);
    expect(withoutTodaySleep.missing).toContain("сон за эту ночь");
    expect(withTodaySleep.missing).not.toContain("сон за эту ночь");
    expect(withTodaySleep.confidence).toBe("high");
    expect(withTodaySleep.value).toBeGreaterThan(withoutTodaySleep.value!);
  });

  it("rejects physiologically invalid heart values instead of scoring them", () => {
    const result = recoveryForDay([
      ...recoveryHistory(),
      { day: today, metric: "hrv", value: 0 },
      { day: today, metric: "resting_hr", value: 20 },
      { day: today, metric: "sleep_hours", value: 8 },
    ], today);
    expect(result.value).toBeNull();
    expect(result.contributors.find((item) => item.key === "hrv")?.value).toBeNull();
    expect(result.contributors.find((item) => item.key === "resting_hr")?.value).toBeNull();
  });

  it("prioritizes heart-rate zones over RPE and fallback intensity", () => {
    const zones = rawWorkoutLoad({
      performed_on: today,
      duration_min: 30,
      avg_hr: 100,
      rpe: 2,
      hr_zone_minutes: { zone1: 5, zone4: 20, zone5: 5 },
    });
    expect(zones).toBe(110);
  });

  it("calculates daily load from movement even without a workout", () => {
    const metrics = Array.from({ length: 15 }, (_, index) => ({
      day: day(index),
      metric: "active_kcal",
      value: index === 0 ? 900 : 400 + index,
      source: "apple_health",
    }));
    const result = loadForDay(metrics, [], today, today);
    expect(result.value).not.toBeNull();
    expect(result.movement).toBeGreaterThan(80);
    expect(result.training).toBeNull();
    expect(result.partialDay).toBe(true);
  });

  it("keeps missing movement as null instead of zero", () => {
    const result = loadForDay([], [], today, today);
    expect(result.value).toBeNull();
    expect(result.movement).toBeNull();
    expect(result.missing).toContain("активные калории или шаги");
  });
});

describe("health age", () => {
  const profile: HealthProfile = {
    user_id: "00000000-0000-0000-0000-000000000001",
    birth_date: "1996-04-10",
    biological_sex: "male",
    time_zone: "Asia/Novosibirsk",
    sleep_target_minutes: 480,
    calorie_target: null,
    protein_target_g: null,
    fat_target_g: null,
    carbs_target_g: null,
    health_age_consent_at: "2026-10-01T00:00:00Z",
    created_at: "2026-10-01T00:00:00Z",
    updated_at: "2026-10-01T00:00:00Z",
  };

  const metrics = Array.from({ length: 31 }, (_, index) => [
    { day: day(index), metric: "steps", value: 9_000 },
    { day: day(index), metric: "sleep_hours", value: 8 },
    { day: day(index), metric: "resting_hr", value: 55 },
  ]).flat();
  const recoveries: HealthScoreResult[] = Array.from({ length: 30 }, (_, index) => ({
    value: 78,
    asOf: day(index),
    status: "ready",
    confidence: "medium",
    algorithmVersion: "test",
    contributors: [],
    missing: [],
  }));

  it("requires explicit consent", () => {
    const result = healthAgeResult({ ...profile, health_age_consent_at: null }, metrics, recoveries, today);
    expect(result.value).toBeNull();
    expect(result.missing).toContain("согласие на расчёт");
  });

  it("returns an integer range and never drifts more than ten years", () => {
    const result = healthAgeResult(profile, metrics, recoveries, today);
    expect(result.value).not.toBeNull();
    expect(result.range).not.toBeNull();
    expect(Math.abs(result.value! - result.chronologicalAge!)).toBeLessThanOrEqual(10);
    expect(result.range!.min).toBeLessThan(result.range!.max);
    expect(result.contributors.filter((item) => item.score != null).length).toBeGreaterThanOrEqual(3);
  });
});
