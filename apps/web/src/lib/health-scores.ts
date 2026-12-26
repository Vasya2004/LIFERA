// Простые и прозрачные формулы оценок. Это не медицинские показатели, а ориентир:
// их легко менять, когда появятся данные с часов.

export type MetricRow = { day: string; metric: string; value: number; source?: string };
export type WorkoutRow = {
  performed_on: string;
  duration_min: number | null;
  avg_hr: number | null;
  rpe: number | null;
};
export type MealRow = {
  kcal: number | null;
  protein_g: number | null;
  fat_g: number | null;
  carbs_g: number | null;
};

export const SLEEP_NEED_HOURS = 8;
const RESTORATIVE_TARGET_SHARE = 0.4; // доля глубокого сна и REM от всего сна
const MIN_BASELINE_DAYS = 5;
const SOURCE_PRIORITY = ["apple_health", "app", "ai", "import"];
const METRIC_ALIASES: Record<string, readonly string[]> = {
  // Older manual entries used mindfulness_minutes while HealthKit has always
  // sent mindful_min. Prefer the canonical key without hiding existing data.
  mindful_min: ["mindful_min", "mindfulness_minutes"],
};

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

/** Значение показателя по дням. Если за день есть несколько источников, берётся самый надёжный. */
export function dailySeries(metrics: MetricRow[], name: string): Map<string, number> {
  const best = new Map<string, { value: number; rank: number }>();
  const names = METRIC_ALIASES[name] ?? [name];
  for (const row of metrics) {
    const aliasRank = names.indexOf(row.metric);
    if (aliasRank === -1) continue;
    const sourceRank = SOURCE_PRIORITY.indexOf(row.source ?? "app");
    const normalizedSource = sourceRank === -1 ? SOURCE_PRIORITY.length : sourceRank;
    const normalized = aliasRank * (SOURCE_PRIORITY.length + 1) + normalizedSource;
    const current = best.get(row.day);
    if (!current || normalized < current.rank) best.set(row.day, { value: row.value, rank: normalized });
  }
  return new Map([...best].map(([day, { value }]) => [day, value]));
}

/** 0–100: 70% длительность сна (норма 8 ч), 30% доля глубокого сна и REM, если они известны. */
export function sleepScore(hours: number, restorativeHours?: number | null): number {
  let duration = clamp(hours / SLEEP_NEED_HOURS, 0, 1) * 100;
  if (hours > SLEEP_NEED_HOURS + 1.5) duration -= 10;
  if (restorativeHours == null || hours <= 0) return Math.round(clamp(duration, 0, 100));
  const share = clamp(restorativeHours / hours / RESTORATIVE_TARGET_SHARE, 0, 1) * 100;
  return Math.round(clamp(0.7 * duration + 0.3 * share, 0, 100));
}

/** Среднее за прошлые дни; без достаточного числа дней базы нет. */
export function baselineOf(values: number[]): number | null {
  return values.length >= MIN_BASELINE_DAYS ? average(values) : null;
}

/**
 * 0–100: вариабельность пульса и пульс покоя относительно личной нормы плюс вклад сна.
 * Без пульса, вариабельности или нормы оценки нет.
 */
export function recoveryScore(input: {
  hrv: number | null;
  restingHr: number | null;
  baselineHrv: number | null;
  baselineRestingHr: number | null;
  sleep: number | null;
}): number | null {
  const { hrv, restingHr, baselineHrv, baselineRestingHr, sleep } = input;
  if (hrv == null || restingHr == null || baselineHrv == null || baselineRestingHr == null) return null;
  if (baselineHrv <= 0 || restingHr <= 0) return null;
  const hrvRatio = hrv / baselineHrv;
  const hrRatio = baselineRestingHr / restingHr;
  const sleepPart = sleep == null ? 0 : (sleep - 70) / 30;
  const x = 0.5 * (hrvRatio - 1) + 0.3 * (hrRatio - 1) + 0.2 * sleepPart;
  return Math.round(clamp(70 + 100 * x, 0, 100));
}

/** Константы формулы нагрузки (ориентир, а не медицинский показатель). */
const STRAIN_SCALE = 120; // чем больше, тем медленнее растёт процент
const KCAL_PER_LOAD_UNIT = 6; // сколько ккал активной энергии равны одной единице нагрузки
const WORKOUT_EXTRA_WEIGHT = 0.5; // тренировки добавляют сверху: интенсивность важнее простой активности

/** Нагрузка тренировок в условных единицах: минуты × интенсивность (по субъективной оценке, пульсу или средняя). */
export function workoutLoad(workouts: WorkoutRow[]): number {
  let load = 0;
  for (const w of workouts) {
    if (!w.duration_min) continue;
    const intensity =
      w.rpe != null ? w.rpe / 10 : w.avg_hr != null ? clamp(w.avg_hr / 190, 0.3, 1) : 0.5;
    load += w.duration_min * intensity;
  }
  return load;
}

/**
 * 0–100: нагрузка за день. Без активной энергии считается только по тренировкам (минуты × тяжесть),
 * с ней: активная энергия за день плюс половинная нагрузка тренировок (чтобы интенсивное занятие весило больше простой ходьбы).
 * Кривая насыщается: 2 часа тяжёлой работы ≈ 63%.
 */
export function strainScore(workouts: WorkoutRow[], activeKcal?: number | null): number {
  const load = workoutLoad(workouts);
  const total = activeKcal != null && activeKcal > 0 ? activeKcal / KCAL_PER_LOAD_UNIT + WORKOUT_EXTRA_WEIGHT * load : load;
  return Math.round(100 * (1 - Math.exp(-total / STRAIN_SCALE)));
}

export function mealTotals(meals: MealRow[]) {
  const sum = (pick: (m: MealRow) => number | null) => meals.reduce((s, m) => s + (pick(m) ?? 0), 0);
  return {
    kcal: Math.round(sum((m) => m.kcal)),
    protein: Math.round(sum((m) => m.protein_g)),
    fat: Math.round(sum((m) => m.fat_g)),
    carbs: Math.round(sum((m) => m.carbs_g)),
  };
}

export function formatHours(hours: number): string {
  const totalMinutes = Math.round(hours * 60);
  return `${Math.floor(totalMinutes / 60)} ч ${String(totalMinutes % 60).padStart(2, "0")} м`;
}

/**
 * Восстановление по последним данным: та же формула, что на странице «Здоровье»
 * (вариабельность пульса и пульс покоя против личной нормы плюс сон). Нет данных или нормы — null.
 */
export function latestRecovery(metrics: MetricRow[]): number | null {
  const lastDay = (map: Map<string, number>) => [...map.keys()].sort().at(-1) ?? null;
  const sleepByDay = dailySeries(metrics, "sleep_hours");
  const deepByDay = dailySeries(metrics, "sleep_deep_hours");
  const remByDay = dailySeries(metrics, "sleep_rem_hours");
  const hrvByDay = dailySeries(metrics, "hrv");
  const restingByDay = dailySeries(metrics, "resting_hr");

  const sleepDay = lastDay(sleepByDay);
  const sleepHours = sleepDay ? (sleepByDay.get(sleepDay) ?? null) : null;
  const restorative =
    sleepDay && (deepByDay.has(sleepDay) || remByDay.has(sleepDay))
      ? (deepByDay.get(sleepDay) ?? 0) + (remByDay.get(sleepDay) ?? 0)
      : null;
  const sleepPoints = sleepHours != null ? sleepScore(sleepHours, restorative) : null;

  const day = lastDay(new Map([...hrvByDay].filter(([d]) => restingByDay.has(d))));
  if (!day) return null;
  const prior = (series: Map<string, number>) => [...series].filter(([d]) => d !== day).map(([, value]) => value);
  return recoveryScore({
    hrv: hrvByDay.get(day) ?? null,
    restingHr: restingByDay.get(day) ?? null,
    baselineHrv: baselineOf(prior(hrvByDay)),
    baselineRestingHr: baselineOf(prior(restingByDay)),
    sleep: sleepPoints,
  });
}
