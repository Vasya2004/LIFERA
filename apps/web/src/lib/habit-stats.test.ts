import { describe, expect, it } from "vitest";
import { daysBetween, habitRows, heatmap, insights, isScheduled, periodRanges, scheduleStreaks, summarize, trendSeries, weekdayRates } from "./habit-stats";

// 2026-10-12 — понедельник
const everyday = [0, 1, 2, 3, 4, 5, 6];
const habit = (over: Partial<{ id: string; weekdays: number[]; created_at: string }> = {}) => ({
  id: "a",
  title: "Бег",
  weekdays: everyday,
  created_at: "2026-01-01T00:00:00Z",
  ...over,
});
const logs = (id: string, days: string[]) => days.map((log_date) => ({ habit_id: id, log_date }));

describe("расписание", () => {
  it("учитывает день недели и дату создания", () => {
    const h = habit({ weekdays: [1], created_at: "2026-10-10T08:00:00Z" });
    expect(isScheduled(h, "2026-10-12")).toBe(true); // понедельник
    expect(isScheduled(h, "2026-10-13")).toBe(false); // вторник
    expect(isScheduled(h, "2026-10-05")).toBe(false); // понедельник, но привычки ещё не было
  });
});

describe("сводка периода", () => {
  it("считает долю, идеальные дни и игнорирует выполнение вне расписания", () => {
    const h = habit({ weekdays: [1, 2] }); // пн, вт
    const l = logs("a", ["2026-10-12", "2026-10-14"]); // пн выполнен, ср не по расписанию
    const s = summarize([h], l, "2026-10-12", "2026-10-18");
    expect(s.scheduled).toBe(2);
    expect(s.done).toBe(1);
    expect(s.rate).toBe(0.5);
    expect(s.perfectDays).toBe(1);
    expect(s.activeDays).toBe(2);
  });

  it("без запланированного доля пустая, а не ноль", () => {
    const s = summarize([], [], "2026-10-12", "2026-10-18");
    expect(s.rate).toBeNull();
  });

  it("границы периода и предыдущий период равной длины", () => {
    const r = periodRanges("2026-10-14", "week");
    expect(r).toEqual({ from: "2026-10-08", to: "2026-10-14", prevFrom: "2026-10-01", prevTo: "2026-10-07" });
    expect(daysBetween(r.from, r.to)).toHaveLength(7);
  });
});

describe("серии по расписанию", () => {
  it("пропускает незапланированные дни и не обрывает серию сегодня", () => {
    const h = habit({ weekdays: [1, 3, 5] }); // пн, ср, пт
    const done = new Set(["2026-10-07", "2026-10-09", "2026-10-12"]); // ср, пт, пн
    const s = scheduleStreaks(h, done, "2026-10-14"); // сегодня среда, ещё не отмечена
    expect(s.current).toBe(3);
    expect(s.best).toBe(3);
  });

  it("пропуск запланированного дня обрывает текущую серию, лучшая сохраняется", () => {
    const h = habit();
    const done = new Set(["2026-10-08", "2026-10-09", "2026-10-10", "2026-10-13", "2026-10-14"]);
    const s = scheduleStreaks(h, done, "2026-10-14");
    expect(s.best).toBe(3);
    expect(s.current).toBe(2);
  });
});

describe("разрезы", () => {
  it("строки по привычкам", () => {
    const rows = habitRows([habit()], logs("a", ["2026-10-13", "2026-10-14"]), "2026-10-08", "2026-10-14");
    expect(rows[0]).toMatchObject({ scheduled: 7, done: 2, current: 2 });
  });

  it("доля по дням недели: индекс 0 — понедельник", () => {
    const s = summarize([habit()], logs("a", ["2026-10-12"]), "2026-10-12", "2026-10-18");
    const w = weekdayRates(s.days);
    expect(w[0].rate).toBe(1);
    expect(w[1].rate).toBe(0);
  });

  it("год сворачивается по неделям", () => {
    const s = summarize([habit()], [], "2026-10-12", "2026-10-25");
    expect(trendSeries(s.days, "year")).toHaveLength(2);
    expect(trendSeries(s.days, "month")).toHaveLength(14);
  });

  it("тепловая карта: колонки-недели, будущие дни пустые", () => {
    const map = heatmap([habit()], [], "2026-10-14", 3);
    expect(map).toHaveLength(3);
    expect(map[0]).toHaveLength(7);
    expect(map[2][2].future).toBe(false); // среда, сегодня
    expect(map[2][3].future).toBe(true);
    expect(map[2][3].rate).toBeNull();
  });
});

describe("выводы", () => {
  it("при малых данных молчит", () => {
    const s = summarize([habit()], [], "2026-10-12", "2026-10-13");
    expect(insights({ summary: s, prevRate: null, rows: [], weekdays: weekdayRates(s.days) })).toEqual([]);
  });

  it("сообщает о росте по сравнению с прошлым периодом", () => {
    const s = summarize([habit()], logs("a", daysBetween("2026-10-12", "2026-10-18")), "2026-10-12", "2026-10-18");
    expect(insights({ summary: s, prevRate: 0.4, rows: [], weekdays: [] })[0]).toContain("выросло на 60");
  });
});
