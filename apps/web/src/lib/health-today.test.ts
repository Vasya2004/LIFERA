import { describe, expect, it } from "vitest";
import { buildContext, coaching, nutritionForDay, nutritionFractions, parseNutritionTargets, periodSummary, recommendedStrain, scoresForDay, suggestTargets, todaySummary } from "./health-today";
import { strainScore } from "./health-scores";

const day = (offset: number) => new Date(Date.parse("2026-10-16T00:00:00Z") - offset * 86_400_000).toISOString().slice(0, 10);
const series = (metric: string, values: number[], startOffset = 1) => values.map((value, i) => ({ day: day(startOffset + i), metric, value }));

describe("нагрузка", () => {
  it("без активной энергии считается как раньше по тренировкам", () => {
    const w = [{ performed_on: "2026-10-16", duration_min: 60, avg_hr: null, rpe: 5 }];
    expect(strainScore(w)).toBe(strainScore(w, null));
    expect(strainScore(w)).toBeGreaterThan(0);
  });

  it("активная энергия увеличивает нагрузку, тренировки добавляют сверху", () => {
    const w = [{ performed_on: "2026-10-16", duration_min: 60, avg_hr: null, rpe: 5 }];
    expect(strainScore([], 360)).toBeGreaterThan(strainScore([], 0));
    expect(strainScore(w, 360)).toBeGreaterThan(strainScore([], 360));
    expect(strainScore([], 360)).toBe(39);
  });

  it("рекомендация растёт с восстановлением и ограничена", () => {
    expect(recommendedStrain(null)).toBeNull();
    expect(recommendedStrain(0)).toBe(25);
    expect(recommendedStrain(100)).toBe(85);
    expect(recommendedStrain(55)).toBe(58);
  });
});

describe("сводка за сегодня", () => {
  const metrics = [
    ...series("hrv", [60, 62, 58, 61, 59, 60]),
    ...series("resting_hr", [55, 54, 56, 55, 55, 56]),
    { day: day(0), metric: "hrv", value: 70 },
    { day: day(0), metric: "resting_hr", value: 52 },
    { day: day(0), metric: "sleep_hours", value: 8 },
    { day: day(0), metric: "sleep_deep_hours", value: 1.2 },
    { day: day(0), metric: "sleep_rem_hours", value: 2 },
    { day: day(0), metric: "active_kcal", value: 300 },
  ];
  const ctx = buildContext(metrics, []);

  it("считает сон, восстановление и нагрузку за сегодня", () => {
    const s = todaySummary(ctx, day(0));
    expect(s.sleep).toBe(100);
    expect(s.sleepHours).toBe(8);
    expect(s.recovery).not.toBeNull();
    expect(s.recovery as number).toBeGreaterThan(70);
    expect(s.strain).toBeGreaterThan(0);
    expect(s.strainTarget).not.toBeNull();
  });

  it("если сегодняшней ночи нет, берёт последнюю и запоминает её день", () => {
    const only = buildContext([{ day: day(1), metric: "sleep_hours", value: 6 }], []);
    const s = todaySummary(only, day(0));
    expect(s.sleepHours).toBe(6);
    expect(s.sleepDay).toBe(day(1));
    expect(s.recovery).toBeNull();
  });

  it("совсем без данных: пусто, нагрузка 0", () => {
    const s = todaySummary(buildContext([], []), day(0));
    expect(s.sleep).toBeNull();
    expect(s.recovery).toBeNull();
    expect(s.strain).toBe(0);
  });
});

describe("период", () => {
  const metrics = [
    ...series("sleep_hours", [8, 6, 7, 8, 5, 7, 8], 0),
    ...series("hrv", [60, 60, 60, 60, 60, 60, 60, 60, 60, 60], 0),
    ...series("resting_hr", [55, 55, 55, 55, 55, 55, 55, 55, 55, 55], 0),
  ];
  const ctx = buildContext(metrics, []);

  it("средние по дням, где есть данные", () => {
    const p = periodSummary(ctx, day(0), 7);
    expect(p.days).toBe(7);
    expect(p.daysWithData).toBeGreaterThan(0);
    expect(p.sleepHours).toBeCloseTo((8 + 6 + 7 + 8 + 5 + 7 + 8) / 7, 5);
    expect(p.sleep).not.toBeNull();
  });

  it("оценка одного дня использует только прошлые дни для нормы", () => {
    const d = scoresForDay(ctx, day(9));
    expect(d.recovery).toBeNull(); // раньше этого дня данных нет
  });
});

describe("коучинг", () => {
  const base = { sleep: 50, sleepHours: 5.5, sleepDay: "d", recovery: 55, recoveryDay: "d", strain: 17, strainTarget: 58, hrv: 60, hrvBaseline: 60, restingHr: 55, daysWithData: 1, days: 1 };

  it("плохой сон и среднее восстановление: спокойная активность и выспаться", () => {
    const text = coaching({ summary: base, period: "today" });
    expect(text).toContain("Плохое качество сна");
    expect(text).toContain("удовлетворительное восстановление");
    expect(text).toContain("спокойной физической активности");
    expect(text).toContain("выспаться");
  });

  it("низкое восстановление: отдых и лёгкая активность", () => {
    expect(coaching({ summary: { ...base, recovery: 20 }, period: "today" })).toContain("лучше отдых");
  });

  it("нагрузка уже выше рекомендованной: отдыхать", () => {
    expect(coaching({ summary: { ...base, strain: 70 }, period: "today" })).toContain("уже достаточно");
  });

  it("высокое восстановление и хороший сон: можно интенсивно, про сон не напоминает", () => {
    const text = coaching({ summary: { ...base, sleep: 90, recovery: 85 }, period: "today" });
    expect(text).toContain("готов к нагрузке");
    expect(text).not.toContain("выспаться");
  });

  it("нет данных: говорит, чего не хватает", () => {
    expect(coaching({ summary: { ...base, sleep: null, recovery: null }, period: "today" })).toContain("мало данных");
  });

  it("за период: префикс и сравнение с прошлым периодом", () => {
    const text = coaching({ summary: { ...base, recovery: 70 }, period: "week", previous: { ...base, recovery: 55 } });
    expect(text.startsWith("За неделю в среднем: ")).toBe(true);
    expect(text).toContain("выше");
    expect(text).toContain("15 п.п.");
  });
});

describe("питание", () => {
  it("цели нужны все четыре и положительные", () => {
    expect(parseNutritionTargets({ kcal: 2200, protein_g: 140, fat_g: 70, carbs_g: 250 })).toEqual({ kcal: 2200, protein_g: 140, fat_g: 70, carbs_g: 250 });
    expect(parseNutritionTargets({ kcal: 2200, protein_g: 0, fat_g: 70, carbs_g: 250 })).toBeNull();
    expect(parseNutritionTargets(null)).toBeNull();
  });

  it("подсказка по весу: калории, белки, жиры и остаток в углеводы", () => {
    expect(suggestTargets(80)).toEqual({ kcal: 2400, protein_g: 144, fat_g: 72, carbs_g: 294 });
  });

  it("данные дня: записи еды важнее Apple, без обоих пусто", () => {
    const meals = [{ eaten_on: "2026-10-16", kcal: 500, protein_g: 30, fat_g: 20, carbs_g: 50 }];
    const apple = [{ day: "2026-10-16", metric: "dietary_kcal", value: 999 }];
    expect(nutritionForDay(meals, apple, "2026-10-16")).toMatchObject({ kcal: 500, source: "meals" });
    expect(nutritionForDay([], apple, "2026-10-16")).toMatchObject({ kcal: 999, source: "apple" });
    expect(nutritionForDay([], [], "2026-10-16")).toMatchObject({ kcal: 0, source: null });
  });

  it("доли от цели", () => {
    const f = nutritionFractions({ kcal: 1100, protein: 70, fat: 35, carbs: 125, source: "meals" }, { kcal: 2200, protein_g: 140, fat_g: 70, carbs_g: 250 });
    expect(f).toEqual({ kcal: 0.5, protein: 0.5, fat: 0.5, carbs: 0.5 });
  });
});
