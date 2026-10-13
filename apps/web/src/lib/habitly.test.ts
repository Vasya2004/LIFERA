import { describe, expect, it } from "vitest";
import {
  HABIT_PALETTE,
  addDaysISO,
  currentStreak,
  dateText,
  earnedAchievements,
  greeting,
  habitColorFor,
  levelInfo,
  progressHeadline,
  weekDays,
  xpFromCompletions,
} from "./habitly";

describe("палитра", () => {
  it("12 пар, стартовые цвета не повторяются", () => {
    expect(HABIT_PALETTE).toHaveLength(12);
    expect(new Set(HABIT_PALETTE.map((c) => c.start)).size).toBe(12);
  });

  it("точный стартовый цвет даёт свою пару, без учёта регистра", () => {
    expect(habitColorFor("#38e1c4").name).toBe("Бирюза");
    expect(habitColorFor("#38E1C4").end).toBe("#3ABEEB");
  });

  it("старый цвет подбирается к ближайшему, пустой даёт запасной", () => {
    expect(habitColorFor("#f04438").name).toMatch(/Малина|Коралл/);
    expect(habitColorFor(null).name).toBe("Орхидея");
    expect(habitColorFor("не цвет").name).toBe("Орхидея");
  });
});

describe("уровни", () => {
  it("пороги и названия", () => {
    expect(levelInfo(0)).toMatchObject({ level: 1, title: "Новичок", ceilingXP: 100, progress: 0 });
    expect(levelInfo(99).level).toBe(1);
    expect(levelInfo(100)).toMatchObject({ level: 2, title: "Ученик" });
    expect(levelInfo(310)).toMatchObject({ level: 3, title: "Практик" });
    expect(levelInfo(310).progress).toBeCloseTo(0.3, 5);
  });

  it("максимальный уровень без верхней границы", () => {
    expect(levelInfo(99999)).toMatchObject({ level: 10, ceilingXP: null, progress: 1 });
  });

  it("10 XP за выполнение, отрицательное считается нулём", () => {
    expect(xpFromCompletions(31)).toBe(310);
    expect(xpFromCompletions(-3)).toBe(0);
    expect(levelInfo(-5).level).toBe(1);
  });
});

describe("тексты", () => {
  it("приветствие по часам", () => {
    expect(greeting(5, "Вася")).toBe("Доброе утро, Вася!");
    expect(greeting(12)).toBe("Добрый день!");
    expect(greeting(22, "  ")).toBe("Добрый вечер!");
    expect(greeting(23)).toBe("Доброй ночи!");
    expect(greeting(3)).toBe("Доброй ночи!");
  });

  it("заголовок прогресса", () => {
    expect(progressHeadline(1)).toBe("Идеальный день! 🎉");
    expect(progressHeadline(0.5)).toBe("Больше половины позади");
    expect(progressHeadline(0.2)).toBe("Хорошее начало");
    expect(progressHeadline(0)).toBe("Пора начинать");
  });

  it("дата", () => {
    expect(dateText("2026-10-12")).toBe("12 октября понедельник");
  });
});

describe("неделя", () => {
  it("начинается с понедельника, воскресенье последнее", () => {
    expect(weekDays("2026-10-12")[0]).toBe("2026-10-12");
    expect(weekDays("2026-10-14")).toEqual([
      "2026-10-12",
      "2026-10-13",
      "2026-10-14",
      "2026-10-15",
      "2026-10-16",
      "2026-10-17",
      "2026-10-18",
    ]);
    expect(weekDays("2026-10-18")[0]).toBe("2026-10-12");
  });

  it("сдвиг через границу месяца", () => {
    expect(addDaysISO("2026-10-31", 1)).toBe("2026-11-01");
    expect(addDaysISO("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("серии и достижения", () => {
  const today = "2026-10-12";
  const days = (n: number) => Array.from({ length: n }, (_, i) => addDaysISO(today, -i));

  it("серия считается от сегодня или вчера", () => {
    expect(currentStreak(new Set(days(3)), today)).toBe(3);
    expect(currentStreak(new Set(days(3).slice(1)), today)).toBe(2);
    expect(currentStreak(new Set(), today)).toBe(0);
    expect(currentStreak(new Set([addDaysISO(today, -2)]), today)).toBe(0);
  });

  const habit = { id: "h1", weekdays: [0, 1, 2, 3, 4, 5, 6] };
  const logs = (n: number, hour = "12") =>
    days(n).map((d) => ({ habit_id: "h1", log_date: d, completed_at: `${d}T${hour}:00:00` }));

  it("нет достижений без выполнений", () => {
    expect(earnedAchievements([habit], [], today).size).toBe(0);
  });

  it("первая неделя и идеальная неделя за 7 дней подряд", () => {
    const earned = earnedAchievements([habit], logs(7), today);
    expect(earned.has("firstWeek")).toBe(true);
    expect(earned.has("perfectWeek")).toBe(true);
    expect(earned.has("streak30")).toBe(false);
  });

  it("идеальная неделя не выдаётся, если пропущен день", () => {
    const partial = logs(7).filter((l) => l.log_date !== addDaysISO(today, -3));
    expect(earnedAchievements([habit], partial, today).has("perfectWeek")).toBe(false);
  });

  it("стрик 30, 100 выполнений и 5 уровень", () => {
    const earned = earnedAchievements([habit], logs(40), today);
    expect(earned.has("streak30")).toBe(true);
    const many = Array.from({ length: 100 }, (_, i) => ({
      habit_id: "h1",
      log_date: addDaysISO(today, -(i % 50)),
      completed_at: "2026-01-01T12:00:00",
    }));
    const earnedMany = earnedAchievements([habit], many, today);
    expect(earnedMany.has("completions100")).toBe(true);
    expect(earnedMany.has("levelFive")).toBe(true);
    const levelFive = Array.from({ length: 69 }, (_, i) => ({
      habit_id: "h1",
      log_date: addDaysISO(today, -i),
      completed_at: "2026-01-01T12:00:00",
    }));
    expect(earnedAchievements([habit], levelFive, today).has("levelFive")).toBe(false);
    expect(earnedAchievements([habit], [...levelFive, { habit_id: "h1", log_date: "2026-01-01", completed_at: "2026-01-01T12:00:00" }], today).has("levelFive")).toBe(true);
  });

  it("ранняя пташка и полуночник считают по местному часу", () => {
    const early = days(10).map((d) => ({ habit_id: "h1", log_date: d, completed_at: new Date(`${d}T06:00:00`).toISOString() }));
    const night = days(10).map((d) => ({ habit_id: "h1", log_date: d, completed_at: new Date(`${d}T23:00:00`).toISOString() }));
    expect(earnedAchievements([habit], early, today).has("earlyBird")).toBe(true);
    expect(earnedAchievements([habit], night, today).has("nightOwl")).toBe(true);
  });
});
