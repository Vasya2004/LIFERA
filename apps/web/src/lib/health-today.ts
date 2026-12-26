// «Сегодня» в здоровье: оценки сна, восстановления и нагрузки за день и за период, коучинг и питание.
// Чистые функции над строками таблиц. Это ориентиры по простым формулам, не медицинские показатели.

import { baselineOf, dailySeries, mealTotals, recoveryScore, sleepScore, strainScore, type MealRow, type MetricRow, type WorkoutRow } from "./health-scores";

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const BASELINE_WINDOW_DAYS = 30;

function addDays(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

// ---------- Контекст: ряды по дням считаются один раз ----------

export type HealthContext = {
  sleep: Map<string, number>;
  deep: Map<string, number>;
  rem: Map<string, number>;
  hrv: Map<string, number>;
  resting: Map<string, number>;
  activeKcal: Map<string, number>;
  workoutsByDay: Map<string, WorkoutRow[]>;
};

export function buildContext(metrics: MetricRow[], workouts: WorkoutRow[]): HealthContext {
  const workoutsByDay = new Map<string, WorkoutRow[]>();
  for (const w of workouts) {
    const list = workoutsByDay.get(w.performed_on) ?? [];
    list.push(w);
    workoutsByDay.set(w.performed_on, list);
  }
  return {
    sleep: dailySeries(metrics, "sleep_hours"),
    deep: dailySeries(metrics, "sleep_deep_hours"),
    rem: dailySeries(metrics, "sleep_rem_hours"),
    hrv: dailySeries(metrics, "hrv"),
    resting: dailySeries(metrics, "resting_hr"),
    activeKcal: dailySeries(metrics, "active_kcal"),
    workoutsByDay,
  };
}

// ---------- Оценки за один день ----------

export type DayScores = {
  day: string;
  sleepScore: number | null;
  sleepHours: number | null;
  recovery: number | null;
  hrv: number | null;
  hrvBaseline: number | null;
  restingHr: number | null;
  strain: number;
};

/** Рекомендованный уровень нагрузки на день: чем лучше восстановление, тем выше. Нет восстановления — нет рекомендации. */
export function recommendedStrain(recovery: number | null): number | null {
  return recovery == null ? null : Math.round(clamp(25 + 0.6 * recovery, 20, 90));
}

/** Норма за прошлые дни (не включая сам день), не старше 30 дней. */
function priorValues(series: Map<string, number>, day: string): number[] {
  const from = addDays(day, -BASELINE_WINDOW_DAYS);
  return [...series].filter(([d]) => d < day && d >= from).map(([, v]) => v);
}

export function scoresForDay(ctx: HealthContext, day: string): DayScores {
  const sleepHours = ctx.sleep.get(day) ?? null;
  const restorative = ctx.deep.has(day) || ctx.rem.has(day) ? (ctx.deep.get(day) ?? 0) + (ctx.rem.get(day) ?? 0) : null;
  const sleep = sleepHours != null ? sleepScore(sleepHours, restorative) : null;

  const hrv = ctx.hrv.get(day) ?? null;
  const restingHr = ctx.resting.get(day) ?? null;
  const hrvBaseline = baselineOf(priorValues(ctx.hrv, day));
  const recovery = recoveryScore({
    hrv,
    restingHr,
    baselineHrv: hrvBaseline,
    baselineRestingHr: baselineOf(priorValues(ctx.resting, day)),
    sleep,
  });

  return {
    day,
    sleepScore: sleep,
    sleepHours,
    recovery,
    hrv,
    hrvBaseline,
    restingHr,
    strain: strainScore(ctx.workoutsByDay.get(day) ?? [], ctx.activeKcal.get(day) ?? null),
  };
}

// ---------- Сводка: сегодня или период ----------

export type Summary = {
  /** 0–100 или null, если данных нет. */
  sleep: number | null;
  sleepHours: number | null;
  /** День, к которому относятся сон и восстановление (для «сегодня» это может быть вчера). */
  sleepDay: string | null;
  recovery: number | null;
  recoveryDay: string | null;
  strain: number;
  strainTarget: number | null;
  hrv: number | null;
  hrvBaseline: number | null;
  restingHr: number | null;
  /** Сколько дней периода дали хоть какие-то оценки. */
  daysWithData: number;
  days: number;
};

const mean = (values: (number | null)[]): number | null => {
  const v = values.filter((x): x is number => x !== null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};
const rounded = (n: number | null) => (n === null ? null : Math.round(n));

/** Последний день не позже `today`, для которого есть значение в ряду. */
function latestDay(series: Map<string, number>, today: string): string | null {
  const days = [...series.keys()].filter((d) => d <= today).sort();
  return days.length ? days[days.length - 1] : null;
}

/** «Сегодня»: сон и восстановление по последним доступным данным (ночь могла ещё не прийти), нагрузка за сам день. */
export function todaySummary(ctx: HealthContext, today: string): Summary {
  const sleepDay = latestDay(ctx.sleep, today);
  const recoveryDay = latestDay(new Map([...ctx.hrv].filter(([d]) => ctx.resting.has(d))), today);
  const sleepScores = sleepDay ? scoresForDay(ctx, sleepDay) : null;
  const recoveryScores = recoveryDay ? scoresForDay(ctx, recoveryDay) : null;
  const strain = scoresForDay(ctx, today).strain;
  const recovery = recoveryScores?.recovery ?? null;
  return {
    sleep: sleepScores?.sleepScore ?? null,
    sleepHours: sleepScores?.sleepHours ?? null,
    sleepDay,
    recovery,
    recoveryDay,
    strain,
    strainTarget: recommendedStrain(recovery),
    hrv: recoveryScores?.hrv ?? null,
    hrvBaseline: recoveryScores?.hrvBaseline ?? null,
    restingHr: recoveryScores?.restingHr ?? null,
    daysWithData: [sleepScores?.sleepScore, recovery].filter((v) => v != null).length > 0 ? 1 : 0,
    days: 1,
  };
}

/** Период: средние оценки по дням, где они посчитались. */
export function periodSummary(ctx: HealthContext, today: string, days: number): Summary {
  const list = Array.from({ length: days }, (_, i) => scoresForDay(ctx, addDays(today, -(days - 1 - i))));
  const recovery = mean(list.map((d) => d.recovery));
  const strainDays = list.filter((d) => d.strain > 0);
  return {
    sleep: rounded(mean(list.map((d) => d.sleepScore))),
    sleepHours: mean(list.map((d) => d.sleepHours)),
    sleepDay: null,
    recovery: rounded(recovery),
    recoveryDay: null,
    strain: Math.round(mean(strainDays.map((d) => d.strain)) ?? 0),
    strainTarget: recommendedStrain(rounded(recovery)),
    hrv: rounded(mean(list.map((d) => d.hrv))),
    hrvBaseline: rounded(mean(list.map((d) => d.hrvBaseline))),
    restingHr: rounded(mean(list.map((d) => d.restingHr))),
    daysWithData: list.filter((d) => d.sleepScore !== null || d.recovery !== null).length,
    days,
  };
}

// ---------- Коучинг ----------

type Band = "low" | "mid" | "high";
const sleepBand = (score: number): Band => (score < 55 ? "low" : score < 75 ? "mid" : "high");
const recoveryBand = (score: number): Band => (score < 34 ? "low" : score < 67 ? "mid" : "high");

const SLEEP_WORD: Record<Band, string> = { low: "Плохое качество сна", mid: "Среднее качество сна", high: "Хорошее качество сна" };
const RECOVERY_WORD: Record<Band, string> = { low: "низкое восстановление", mid: "удовлетворительное восстановление", high: "высокое восстановление" };

export const NO_DATA_COACHING = "Пока мало данных: нужны пульс покоя и вариабельность пульса минимум за 5 дней и записи сна из часов или вручную.";

/**
 * Короткий совет по сегодняшним цифрам (или по средним за период). Фразы собираются правилами, ничего не выдумывается.
 * `previous` — тот же период раньше, для сравнения (только для периодов).
 */
export function coaching(input: { summary: Summary; period: "today" | "week" | "month" | "quarter"; previous?: Summary | null }): string {
  const { summary, period, previous } = input;
  const { sleep, recovery, strain, strainTarget } = summary;
  if (sleep === null && recovery === null) return NO_DATA_COACHING;

  const head = [
    sleep !== null ? SLEEP_WORD[sleepBand(sleep)] : null,
    recovery !== null ? RECOVERY_WORD[recoveryBand(recovery)] : null,
  ].filter((x): x is string => x !== null);
  const first = head.length === 2 ? `${head[0]} и ${head[1]}.` : `${head[0]}.`;
  const prefix = period === "today" ? "" : `${{ week: "За неделю", month: "За месяц", quarter: "За 90 дней" }[period]} в среднем: `;
  const lead = prefix ? `${prefix}${first[0].toLowerCase()}${first.slice(1)}` : first;

  const parts = [lead];
  if (period === "today") {
    if (strainTarget !== null && strain >= strainTarget) {
      parts.push("Нагрузки на сегодня уже достаточно: дайте организму восстановиться.");
    } else if (recovery !== null) {
      const band = recoveryBand(recovery);
      parts.push(
        band === "low"
          ? "Сегодня лучше отдых: прогулка, растяжка, лёгкая разминка."
          : band === "mid"
            ? "Отдайте предпочтение спокойной физической активности и умеренной нагрузке без рекордов."
            : "Организм готов к нагрузке: хороший день для интенсивной тренировки.",
      );
    }
    if (sleep !== null && sleepBand(sleep) !== "high") parts.push("Постарайтесь хорошо выспаться сегодня ночью.");
  } else {
    if (sleep !== null && sleepBand(sleep) === "low") parts.push("Сон заметно ниже нормы: стоит добавить время на сон.");
    if (previous?.recovery != null && recovery !== null) {
      const diff = recovery - previous.recovery;
      if (Math.abs(diff) >= 5) parts.push(`Восстановление ${diff > 0 ? "выше" : "ниже"}, чем в прошлый такой же период, на ${Math.abs(Math.round(diff))} п.п.`);
    }
  }
  return parts.join(" ");
}

// ---------- Питание ----------

export type NutritionTargets = { kcal: number; protein_g: number; fat_g: number; carbs_g: number };
export type NutritionDay = { kcal: number; protein: number; fat: number; carbs: number; source: "meals" | "apple" | null };

const positive = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

/** Цели из настроек; если хоть одно значение не число больше нуля, целей нет. */
export function parseNutritionTargets(value: unknown): NutritionTargets | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  return positive(v.kcal) && positive(v.protein_g) && positive(v.fat_g) && positive(v.carbs_g)
    ? { kcal: v.kcal, protein_g: v.protein_g, fat_g: v.fat_g, carbs_g: v.carbs_g }
    : null;
}

/** Подсказка по весу: белки 1,8 г/кг, жиры 0,9 г/кг, калории 30 ккал/кг, углеводы остаток от калорий. */
export function suggestTargets(weightKg: number): NutritionTargets {
  const kcal = Math.round((weightKg * 30) / 50) * 50;
  const protein = Math.round(weightKg * 1.8);
  const fat = Math.round(weightKg * 0.9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein_g: protein, fat_g: fat, carbs_g: carbs };
}

/** Питание за день: записи «Еда»; если их нет, показатели питания из Apple Здоровья за этот день. */
export function nutritionForDay(meals: (MealRow & { eaten_on: string })[], metrics: MetricRow[], day: string): NutritionDay {
  const mine = meals.filter((m) => m.eaten_on === day);
  if (mine.length > 0) return { ...mealTotals(mine), source: "meals" };
  const kcal = dailySeries(metrics, "dietary_kcal").get(day);
  const protein = dailySeries(metrics, "protein_g").get(day);
  const fat = dailySeries(metrics, "fat_g").get(day);
  const carbs = dailySeries(metrics, "carbs_g").get(day);
  if (kcal === undefined && protein === undefined && fat === undefined && carbs === undefined) {
    return { kcal: 0, protein: 0, fat: 0, carbs: 0, source: null };
  }
  return { kcal: Math.round(kcal ?? 0), protein: Math.round(protein ?? 0), fat: Math.round(fat ?? 0), carbs: Math.round(carbs ?? 0), source: "apple" };
}

/** Доли от цели, 0–1 (может быть больше 1 при превышении). */
export function nutritionFractions(day: NutritionDay, targets: NutritionTargets) {
  return {
    kcal: day.kcal / targets.kcal,
    protein: day.protein / targets.protein_g,
    fat: day.fat / targets.fat_g,
    carbs: day.carbs / targets.carbs_g,
  };
}
