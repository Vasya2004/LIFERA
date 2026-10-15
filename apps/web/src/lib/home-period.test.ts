import { describe, expect, it } from "vitest";
import { aggregate, barLabels, bucketCount, bucketSeries, chartDays, parsePeriod, periodDays } from "./home-period";

const pts = (values: (number | null)[]) => values.map((value, i) => ({ day: `2026-10-${String(i + 1).padStart(2, "0")}`, value }));

describe("период главной", () => {
  it("разбирает сохранённое значение, мусор даёт «сегодня»", () => {
    expect(parsePeriod("30")).toBe("30");
    expect(parsePeriod("year")).toBe("today");
    expect(parsePeriod(null)).toBe("today");
  });

  it("дни периода и графика", () => {
    expect(periodDays("today")).toBe(1);
    expect(periodDays("90")).toBe(90);
    expect(chartDays("today")).toBe(7);
    expect(chartDays("30")).toBe(30);
  });

  it("укрупняет ряд: среднее по дням с данными, пустые корзины null", () => {
    expect(bucketSeries(pts([1, 3, null, null, 5, 7]), 3)).toEqual([2, null, 6]);
    expect(bucketSeries(pts([1, 2, 3]), 7)).toEqual([1, 2, 3]);
  });

  it("сводка по дням с данными", () => {
    expect(aggregate(pts([10, null, 20, 30]))).toEqual({ average: 20, min: 10, max: 30, daysWithData: 3 });
    expect(aggregate(pts([null, null])).average).toBeNull();
  });

  it("подписи: неделя по дням, длинные периоды только по краям", () => {
    const week = pts([1, 2, 3, 4, 5, 6, 7]);
    expect(barLabels(week, "7", (d) => d.slice(-2), (d) => d)).toEqual(["01", "02", "03", "04", "05", "06", "07"]);
    const month = pts(Array.from({ length: 30 }, () => 1));
    const labels = barLabels(month, "30", () => "", (d) => d.slice(-2));
    expect(labels).toHaveLength(bucketCount("30"));
    expect(labels[0]).toBe("01");
    expect(labels[labels.length - 1]).toBe("30");
    expect(labels.slice(1, -1).every((l) => l === "")).toBe(true);
  });
});
