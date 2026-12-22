import { describe, expect, it } from "vitest";
import { parseSyntropyExport } from "./syntropy";

const TZ = "Europe/Kyiv";

describe("Syntropy daily import", () => {
  it("maps grouped metrics into the existing Apple Health catalog", () => {
    const result = parseSyntropyExport({
      grouping: "day",
      data: {
        metrics: [
          { name: "HKQuantityTypeIdentifierStepCount", units: "count", data: [{ date: "2026-10-10", qty: 6100 }] },
          { name: "active_energy", unit: "kJ", data: [{ date: "2026-10-10", sum: 418.4 }] },
          { name: "heart_rate_variability", unit: "s", data: [{ date: "2026-10-10", average: 0.045 }] },
          { name: "heart_rate", unit: "bpm", data: [{ date: "2026-10-10", avg: 70, min: 50, max: 150 }] },
          { name: "body_mass", unit: "lb", data: [{ date: "2026-10-10", last: 150 }] },
          { name: "unsupported_type", unit: "count", data: [{ date: "2026-10-10", value: 3 }] },
        ],
      },
    }, TZ);
    expect(result.metrics).toEqual(expect.arrayContaining([
      { day: "2026-10-10", metric: "steps", value: 6100, unit: "шт" },
      { day: "2026-10-10", metric: "active_kcal", value: 100, unit: "ккал" },
      { day: "2026-10-10", metric: "hrv", value: 45, unit: "мс" },
      { day: "2026-10-10", metric: "hr_avg", value: 70, unit: "уд/мин" },
      { day: "2026-10-10", metric: "hr_min", value: 50, unit: "уд/мин" },
      { day: "2026-10-10", metric: "hr_max", value: 150, unit: "уд/мин" },
      { day: "2026-10-10", metric: "weight", value: 68.039, unit: "кг" },
    ]));
    expect(result.ignoredTypes).toEqual(["unsupported_type"]);
  });

  it("accepts grouped dictionaries and preserves zero activity", () => {
    const result = parseSyntropyExport({ metrics: {
      HKQuantityTypeIdentifierStepCount: [{ day: "2026-10-10", value: 0, unit: "count" }],
    }}, TZ);
    expect(result.metrics).toEqual([{ day: "2026-10-10", metric: "steps", value: 0, unit: "шт" }]);
  });

  it("rejects raw quantity samples, overlapping daily values and unknown units", () => {
    expect(() => parseSyntropyExport({ grouping: "hour", metrics: {} }, TZ)).toThrow(/daily grouping/);
    expect(() => parseSyntropyExport({ metrics: { steps: [
      { day: "2026-10-10", value: 1000 }, { day: "2026-10-10", value: 2000 },
    ] } }, TZ)).toThrow(/Multiple values/);
    expect(() => parseSyntropyExport({ metrics: { weight: [{ date: "2026-10-10", value: 75, unit: "unknown" }] } }, TZ)).toThrow(/Unsupported unit/);
  });

  it("uses one coherent sleep source across midnight instead of adding Watch and WHOOP together", () => {
    const result = parseSyntropyExport({ sleep: [
      { sourceName: "Apple Watch", startDate: "2026-10-10T20:00:00Z", endDate: "2026-10-10T22:00:00Z", value: "asleepCore" },
      { sourceName: "Apple Watch", startDate: "2026-10-10T22:00:00Z", endDate: "2026-10-11T00:00:00Z", value: "asleepDeep" },
      { sourceName: "Apple Watch", startDate: "2026-10-11T00:00:00Z", endDate: "2026-10-11T04:00:00Z", value: "asleepREM" },
      { sourceName: "WHOOP", startDate: "2026-10-10T20:30:00Z", endDate: "2026-10-11T04:00:00Z", value: "asleepCore" },
    ] }, TZ);
    expect(result.metrics).toEqual(expect.arrayContaining([
      { day: "2026-10-11", metric: "sleep_hours", value: 8, unit: "ч" },
      { day: "2026-10-11", metric: "sleep_core_hours", value: 2, unit: "ч" },
      { day: "2026-10-11", metric: "sleep_deep_hours", value: 2, unit: "ч" },
      { day: "2026-10-11", metric: "sleep_rem_hours", value: 4, unit: "ч" },
    ]));
  });

  it("keeps distinct same-day workouts while merging duplicate Watch and WHOOP records", () => {
    const workout = {
      activityType: "HKWorkoutActivityTypeRunning", durationMinutes: 30,
      distanceKm: 5, activeCalories: 300, averageHeartRate: 140,
    };
    const result = parseSyntropyExport({ workouts: [
      { ...workout, uuid: "whoop-id", source: "WHOOP", startDate: "2026-10-10T07:00:30Z", endDate: "2026-10-10T07:30:30Z" },
      { ...workout, uuid: "watch-id", source: "Apple Watch", startDate: "2026-10-10T07:00:00Z", endDate: "2026-10-10T07:30:00Z" },
      { ...workout, uuid: "evening-id", source: "Apple Watch", startDate: "2026-10-10T17:00:00Z", endDate: "2026-10-10T17:30:00Z" },
    ] }, TZ);
    expect(result.workouts.map(row => row.external_id)).toEqual(["watch-id", "evening-id"]);
    expect(result.workouts[0]).toMatchObject({ kind: "run", duration_min: 30, distance_km: 5, kcal: 300, avg_hr: 140 });
  });
});
