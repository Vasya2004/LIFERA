import { describe, expect, it } from "vitest";
import { weeklyInsights } from "@/lib/weekly-insights";

describe("weekly insights", () => {
  it("finds a local habit and mood relationship", () => {
    const days = ["2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04"];
    const habitLogs = days.flatMap((day, index) => Array.from({ length: index + 1 }, () => ({ log_date: day })));
    const journal = days.map((occurred_on, index) => ({ occurred_on, mood: index + 1 }));
    expect(weeklyInsights({ metrics: [], journal, workouts: [], habitLogs })[0]).toMatchObject({ id: "habits-mood", tone: "positive" });
  });

  it("does not invent a relationship with too little data", () => {
    expect(weeklyInsights({ metrics: [], journal: [{ occurred_on: "2026-10-01", mood: 5 }], workouts: [], habitLogs: [{ log_date: "2026-10-01" }] })).toEqual([]);
  });
});
