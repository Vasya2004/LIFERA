import { describe, expect, it } from "vitest";
import { buildWeeklyReview, tileWeekOffset, weekBounds, weekLabel, weekStartISO, type ReviewInput } from "./weekly";

const TODAY = "2026-10-13"; // вторник; неделя 12–18 октября

describe("недели", () => {
  it("понедельник недели считается по любому дню", () => {
    expect(weekStartISO("2026-10-13")).toBe("2026-10-12");
    expect(weekStartISO("2026-10-18")).toBe("2026-10-12");
    expect(weekStartISO("2026-10-12")).toBe("2026-10-12");
  });

  it("текущая и прошлая неделя", () => {
    expect(weekBounds(TODAY, 0)).toEqual({ from: "2026-10-12", to: "2026-10-18", isCurrent: true, elapsedDays: 2 });
    expect(weekBounds(TODAY, -1)).toEqual({ from: "2026-10-05", to: "2026-10-11", isCurrent: false, elapsedDays: 7 });
  });

  it("подпись недели в одном месяце и на стыке", () => {
    expect(weekLabel("2026-10-05", "2026-10-11")).toBe("5–11 октября");
    expect(weekLabel("2026-09-28", "2026-10-04")).toBe("28 сентября – 4 октября");
  });

  it("плитка на главной: понедельник и четверг–воскресенье", () => {
    expect(tileWeekOffset("2026-10-12")).toBe(-1);
    expect(tileWeekOffset("2026-10-13")).toBeNull();
    expect(tileWeekOffset("2026-10-14")).toBeNull();
    expect(tileWeekOffset("2026-10-15")).toBe(0);
    expect(tileWeekOffset("2026-10-18")).toBe(0);
  });
});

function base(extra: Partial<ReviewInput> = {}): ReviewInput {
  return { today: "2026-10-18", offset: 0, metrics: [], workouts: [], habits: [], logs: [], skills: [], sessions: [], steps: [], achievements: [], ...extra };
}

const sleep = (day: string, value: number) => ({ day, metric: "sleep_hours", value });

describe("итоги недели", () => {
  it("пустая неделя честно говорит, что данных мало", () => {
    const review = buildWeeklyReview(base());
    expect(review.hasData).toBe(false);
    expect(review.headline.title).toBe("Мало данных за эту неделю");
    expect(review.sleepHours.value).toBeNull();
  });

  it("сон считается только при трёх днях с данными и сравнивается с прошлой неделей", () => {
    const metrics = [
      sleep("2026-10-12", 7), sleep("2026-10-13", 7), sleep("2026-10-14", 7),
      sleep("2026-10-05", 6), sleep("2026-10-06", 6.5), sleep("2026-10-07", 6),
    ];
    const review = buildWeeklyReview(base({ metrics }));
    expect(review.sleepHours.value).toBe(7);
    expect(review.sleepHours.previous).toBeCloseTo(6.1667, 3);
    expect(review.headline.title).toBe("Хорошая неделя");
    expect(review.headline.detail).toContain("Сон на 50 мин дольше обычного");
    expect(buildWeeklyReview(base({ metrics: [sleep("2026-10-12", 7), sleep("2026-10-13", 7)] })).sleepHours.value).toBeNull();
  });

  it("привычки: выполнено из запланированного и лучшая серия", () => {
    const habits = [{ id: "a", title: "Зарядка", weekdays: [0, 1, 2, 3, 4, 5, 6] }];
    const logs = ["2026-10-14", "2026-10-15", "2026-10-16", "2026-10-17", "2026-10-18"].map((log_date) => ({ habit_id: "a", log_date }));
    const review = buildWeeklyReview(base({ habits, logs }));
    expect(review.habits.planned).toBe(7);
    expect(review.habits.done).toBe(5);
    expect(review.habits.percent).toBe(71);
    expect(review.habits.bestStreak).toEqual({ title: "Зарядка", days: 5 });
  });

  it("считает тренировки, практику навыков, этапы целей и достижения за неделю", () => {
    const review = buildWeeklyReview(
      base({
        workouts: [{ performed_on: "2026-10-13", duration_min: 45, kind: "run" }, { performed_on: "2026-10-05", duration_min: 30, kind: "run" }],
        skills: [{ id: "s", title: "Английский" }],
        sessions: [{ skill_id: "s", practiced_on: "2026-10-14", minutes: 60 }, { skill_id: "s", practiced_on: "2026-10-01", minutes: 100 }],
        steps: [{ done_on: "2026-10-15" }, { done_on: "2026-10-01" }, { done_on: null }],
        achievements: [{ title: "Полумарафон", achieved_on: "2026-10-16" }],
      }),
    );
    expect(review.workouts).toMatchObject({ count: 1, previousCount: 1, minutes: 45 });
    expect(review.skills).toMatchObject({ minutes: 60, top: { title: "Английский", minutes: 60 } });
    expect(review.goals.stepsDone).toBe(1);
    expect(review.achievements).toEqual([{ title: "Полумарафон", date: "2026-10-16" }]);
  });

  it("слабая неделя называет, что просело", () => {
    const steps = (day: string, value: number) => ({ day, metric: "steps", value });
    const metrics = [steps("2026-10-12", 4000), steps("2026-10-13", 4000), steps("2026-10-14", 4000), steps("2026-10-05", 8000), steps("2026-10-06", 8000), steps("2026-10-07", 8000)];
    const review = buildWeeklyReview(base({ metrics }));
    expect(review.headline.title).toBe("Неделя послабее");
    expect(review.headline.weak).toBe("Слабее: шаги просели на 50%.");
  });

  it("рост привычек с нуля до 11% хорошей неделей не считается", () => {
    const habits = [{ id: "a", title: "Зарядка", weekdays: [0, 1, 2, 3, 4, 5, 6] }];
    const review = buildWeeklyReview(base({ today: "2026-10-13", habits, logs: [{ habit_id: "a", log_date: "2026-10-12" }] }));
    expect(review.habits.percent).toBe(50);
    const low = buildWeeklyReview(base({ today: "2026-10-17", habits, logs: [{ habit_id: "a", log_date: "2026-10-12" }] }));
    expect(low.habits.percent).toBe(17);
    expect(low.headline.title).not.toBe("Хорошая неделя");
  });

  it("незаконченную неделю по тренировкам с прошлой не сравнивает", () => {
    const review = buildWeeklyReview(base({ today: "2026-10-13", workouts: [{ performed_on: "2026-10-05", duration_min: 30, kind: "run" }, { performed_on: "2026-10-06", duration_min: 30, kind: "run" }] }));
    expect(review.headline.weak).toBeNull();
    const done = buildWeeklyReview(base({ today: "2026-10-20", offset: -1, workouts: [{ performed_on: "2026-10-13", duration_min: 30, kind: "run" }, { performed_on: "2026-10-14", duration_min: 30, kind: "run" }, { performed_on: "2026-10-05", duration_min: 30, kind: "run" }] }));
    expect(done.workouts).toMatchObject({ count: 2, previousCount: 1 });
    expect(done.headline.title).toBe("Хорошая неделя");
  });
});
