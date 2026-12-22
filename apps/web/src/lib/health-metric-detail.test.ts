import { describe, expect, it } from "vitest";
import { detailForMetric, detailSeries, periodStats } from "./health-metric-detail";

describe("health metric details", () => {
  it("summarises steps with totals, records and a previous-period comparison", () => {
    const detail = detailForMetric("steps")!;
    const series = [
      { day: "2026-10-01", value: 3000 },
      { day: "2026-10-02", value: 5000 },
      { day: "2026-10-03", value: 7000 },
      { day: "2026-10-04", value: 9000 },
    ];
    const stats = periodStats(detail, series, 2);
    expect(stats.aggregate).toBe(16000);
    expect(stats.previousAggregate).toBe(8000);
    expect(stats.bestDay).toEqual({ day: "2026-10-04", value: 9000 });
  });

  it("uses the lower resting heart rate as the personal best", () => {
    const detail = detailForMetric("resting_hr")!;
    const stats = periodStats(detail, [
      { day: "2026-10-01", value: 60 },
      { day: "2026-10-02", value: 52 },
    ], 2);
    expect(stats.bestDay).toEqual({ day: "2026-10-02", value: 52 });
  });

  it("builds recovery only after a personal baseline is available", () => {
    const detail = detailForMetric("recovery")!;
    const metrics = Array.from({ length: 7 }, (_, index) => {
      const day = `2026-10-${String(index + 1).padStart(2, "0")}`;
      return [
        { day, metric: "hrv", value: 60 },
        { day, metric: "resting_hr", value: 55 },
        { day, metric: "sleep_hours", value: 8 },
      ];
    }).flat();
    const series = detailSeries(detail, metrics, [], "2026-10-07", 7);
    expect(series.slice(0, 5).every((point) => point.value === null)).toBe(true);
    expect(series.at(-1)?.value).not.toBeNull();
  });
});
