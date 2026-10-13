import { describe, expect, it } from "vitest";
import { ageLabel, habitsToday, latestAchievement, latestMetric, nearestGoal, practiceSeries, recentSeries, weekdayLetter, type GoalLite } from "./home";

// 2026-10-12 — понедельник (1)
const TODAY = "2026-10-12";
const all = [0, 1, 2, 3, 4, 5, 6];

describe("привычки на сегодня", () => {
  it("считает только запланированные на этот день недели", () => {
    const habits = [
      { id: "a", weekdays: all },
      { id: "b", weekdays: [1, 3] },
      { id: "c", weekdays: [2] },
    ];
    expect(habitsToday(habits, ["a"], TODAY)).toEqual({ done: 1, total: 2 });
  });

  it("выполненная привычка не на сегодня не засчитывается", () => {
    expect(habitsToday([{ id: "c", weekdays: [2] }], ["c"], TODAY)).toEqual({ done: 0, total: 0 });
  });

  it("пустой список", () => {
    expect(habitsToday([], [], TODAY)).toEqual({ done: 0, total: 0 });
  });
});

const goal = (over: Partial<GoalLite>): GoalLite => ({
  id: "g",
  title: "Цель",
  status: "active",
  target_date: null,
  start_value: null,
  current_value: null,
  target_value: null,
  ...over,
});

describe("ближайшая цель", () => {
  it("нет целей или нет идущих — null", () => {
    expect(nearestGoal([], [], TODAY)).toBeNull();
    expect(nearestGoal([goal({ status: "achieved" })], [], TODAY)).toBeNull();
  });

  it("сначала с ближайшим сроком, без срока последние", () => {
    const result = nearestGoal(
      [goal({ id: "x", title: "Без срока" }), goal({ id: "y", title: "Поздно", target_date: "2027-01-01" }), goal({ id: "z", title: "Скоро", target_date: "2026-11-01" })],
      [],
      TODAY,
    );
    expect(result?.id).toBe("z");
  });

  it("считает процент по числам и отмечает просрочку", () => {
    const result = nearestGoal(
      [goal({ id: "p", title: "Накопить", target_date: "2026-10-01", start_value: 0, current_value: 50, target_value: 100 })],
      [],
      TODAY,
    );
    expect(result).toMatchObject({ id: "p", percent: 50, overdue: true });
  });
});

describe("последнее достижение", () => {
  it("берёт самое свежее по дате", () => {
    const list = [
      { id: "1", title: "Старое", achieved_on: "2026-01-01" },
      { id: "2", title: "Новое", achieved_on: "2026-09-30" },
    ];
    expect(latestAchievement(list)?.title).toBe("Новое");
  });

  it("пусто — null", () => {
    expect(latestAchievement([])).toBeNull();
  });
});

describe("последнее значение показателя", () => {
  const rows = [
    { day: "2026-10-09", metric: "steps", value: 7000 },
    { day: "2026-10-11", metric: "steps", value: 8617 },
    { day: "2026-10-12", metric: "sleep_hours", value: 4.75 },
    { day: "2026-10-10", metric: "sleep_hours", value: 7 },
  ];

  it("берёт самый свежий день и считает давность", () => {
    expect(latestMetric(rows, "steps", TODAY)).toEqual({ value: 8617, day: "2026-10-11", ageDays: 1 });
    expect(latestMetric(rows, "sleep_hours", TODAY)).toEqual({ value: 4.75, day: "2026-10-12", ageDays: 0 });
  });

  it("нет записей — null", () => {
    expect(latestMetric(rows, "weight", TODAY)).toBeNull();
    expect(latestMetric([], "steps", TODAY)).toBeNull();
  });

  it("подписи давности", () => {
    expect(ageLabel(0)).toBe("сегодня");
    expect(ageLabel(1)).toBe("вчера");
    expect(ageLabel(4)).toBe("4 дн. назад");
  });
});

describe("ряды за последние дни", () => {
  it("всегда ровно N дней, заканчивая сегодняшним, пропуски — null", () => {
    const series = recentSeries([{ day: "2026-10-11", metric: "steps", value: 8000 }], "steps", TODAY, 7);
    expect(series).toHaveLength(7);
    expect(series[6]).toEqual({ day: "2026-10-12", value: null });
    expect(series[5]).toEqual({ day: "2026-10-11", value: 8000 });
    expect(series[0].day).toBe("2026-10-06");
  });

  it("практика суммируется по дням, пустые дни — 0", () => {
    const series = practiceSeries(
      [
        { practiced_on: "2026-10-12", minutes: 20 },
        { practiced_on: "2026-10-12", minutes: 25 },
        { practiced_on: "2026-10-10", minutes: 30 },
      ],
      TODAY,
      3,
    );
    expect(series.map((p) => p.value)).toEqual([30, 0, 45]);
  });

  it("буква дня недели", () => {
    expect(weekdayLetter("2026-10-12")).toBe("П");
    expect(weekdayLetter("2026-10-18")).toBe("В");
  });
});
