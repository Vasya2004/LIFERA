import { dailySeries, sleepScore, type MetricRow } from "@/lib/health-scores";
import type { HealthProfile, HeartRateZoneMinutes } from "@/lib/health-domain";

export const HEALTH_SCORE_ALGORITHM_VERSION = "lifera-health-v1";

export type HealthContributor = {
  key: string;
  label: string;
  value: number | null;
  baseline: number | null;
  score: number | null;
  weight: number;
  impact: "positive" | "neutral" | "negative" | "missing";
};

export type HealthScoreResult = {
  value: number | null;
  asOf: string | null;
  status: "insufficient" | "calibrating" | "ready";
  confidence: "low" | "medium" | "high" | null;
  algorithmVersion: string;
  contributors: HealthContributor[];
  missing: string[];
};

export type ScoreWorkout = {
  performed_on: string;
  duration_min: number | null;
  avg_hr: number | null;
  rpe: number | null;
  kind?: string | null;
  kcal?: number | null;
  hr_zone_minutes?: HeartRateZoneMinutes | null;
};

export type LoadResult = HealthScoreResult & {
  training: number | null;
  movement: number | null;
  partialDay: boolean;
  rawTrainingLoad: number | null;
};

export type HealthAgeResult = HealthScoreResult & {
  range: { min: number; max: number } | null;
  chronologicalAge: number | null;
};

const RECOVERY_WEIGHTS = {
  hrv: 0.35,
  resting_hr: 0.25,
  sleep: 0.25,
  resp_rate: 0.05,
  wrist_temp: 0.05,
  spo2: 0.05,
} as const;

const clamp = (value: number, min = 0, max = 100) => Math.min(max, Math.max(min, value));
const round = (value: number) => Math.round(value);

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

export function robustBaseline(values: readonly number[]) {
  const center = median(values);
  if (center == null) return { median: null, mad: null };
  const deviation = median(values.map((value) => Math.abs(value - center))) ?? 0;
  return { median: center, mad: deviation };
}

function robustZ(value: number, values: readonly number[]) {
  const baseline = robustBaseline(values);
  if (baseline.median == null) return { z: 0, baseline: null };
  // 1.4826 turns MAD into a robust standard-deviation estimate. A small
  // fallback keeps stable personal baselines useful without dividing by zero.
  const scale = Math.max((baseline.mad ?? 0) * 1.4826, Math.abs(baseline.median) * 0.05, 1);
  return { z: clamp((value - baseline.median) / scale, -3, 3), baseline: baseline.median };
}

function impact(score: number | null): HealthContributor["impact"] {
  if (score == null) return "missing";
  if (score >= 75) return "positive";
  if (score < 55) return "negative";
  return "neutral";
}

function weightedScore(contributors: readonly HealthContributor[]) {
  const available = contributors.filter((item) => item.score != null && item.weight > 0);
  const weight = available.reduce((sum, item) => sum + item.weight, 0);
  if (weight === 0) return null;
  return round(available.reduce((sum, item) => sum + item.score! * item.weight, 0) / weight);
}

function previousValues(series: Map<string, number>, day: string, limit: number) {
  return [...series]
    .filter(([date]) => date < day)
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, limit)
    .map(([, value]) => value);
}

function confidenceFor(days: number): HealthScoreResult["confidence"] {
  if (days < 7) return null;
  if (days < 14) return "low";
  if (days < 28) return "medium";
  return "high";
}

function contributor(
  key: string,
  label: string,
  value: number | null,
  baselineValues: readonly number[],
  weight: number,
  direction: "higher" | "lower" | "stable",
  range: readonly [number, number],
): HealthContributor {
  const validHistory = baselineValues.filter((item) => item >= range[0] && item <= range[1]);
  const validValue = value != null && value >= range[0] && value <= range[1] ? value : null;
  if (validValue == null || validHistory.length < 7) {
    return { key, label, value: validValue, baseline: median(validHistory), score: null, weight, impact: "missing" };
  }
  const normalized = robustZ(validValue, validHistory);
  const signed = direction === "higher" ? normalized.z : direction === "lower" ? -normalized.z : -Math.abs(normalized.z);
  const score = round(clamp((direction === "stable" ? 85 : 70) + signed * 12));
  return { key, label, value: validValue, baseline: normalized.baseline, score, weight, impact: impact(score) };
}

function sleepContributor(metrics: readonly MetricRow[], day: string): HealthContributor {
  const hours = dailySeries([...metrics], "sleep_hours").get(day) ?? null;
  const deep = dailySeries([...metrics], "sleep_deep_hours").get(day) ?? 0;
  const rem = dailySeries([...metrics], "sleep_rem_hours").get(day) ?? 0;
  const score = hours == null || hours < 3 || hours > 14 ? null : sleepScore(hours, deep + rem || null);
  return {
    key: "sleep",
    label: "Сон",
    value: hours,
    baseline: 8,
    score,
    weight: RECOVERY_WEIGHTS.sleep,
    impact: impact(score),
  };
}

export function recoveryForDay(metrics: readonly MetricRow[], day: string): HealthScoreResult {
  const rows = [...metrics];
  const hrv = dailySeries(rows, "hrv");
  const resting = dailySeries(rows, "resting_hr");
  const respiratory = dailySeries(rows, "resp_rate");
  const temperature = dailySeries(rows, "wrist_temp");
  const oxygen = dailySeries(rows, "spo2");
  const pairedDays = [...hrv.keys()].filter((date) => date < day && resting.has(date)).sort().slice(-28);
  const hrvHistory = pairedDays.map((date) => hrv.get(date)!).filter((value) => value > 0);
  const restingHistory = pairedDays.map((date) => resting.get(date)!).filter((value) => value > 0);
  const missing: string[] = [];
  if (!hrv.has(day)) missing.push("ВСР за эту ночь");
  if (!resting.has(day)) missing.push("пульс покоя за эту ночь");
  if (pairedDays.length < 7) missing.push(`${7 - pairedDays.length} дн. для личной нормы`);

  const contributors: HealthContributor[] = [
    contributor("hrv", "ВСР", hrv.get(day) ?? null, hrvHistory, RECOVERY_WEIGHTS.hrv, "higher", [1, 300]),
    contributor("resting_hr", "Пульс покоя", resting.get(day) ?? null, restingHistory, RECOVERY_WEIGHTS.resting_hr, "lower", [30, 220]),
    sleepContributor(rows, day),
    contributor("resp_rate", "Частота дыхания", respiratory.get(day) ?? null, previousValues(respiratory, day, 28), RECOVERY_WEIGHTS.resp_rate, "stable", [5, 40]),
    contributor("wrist_temp", "Температура запястья", temperature.get(day) ?? null, previousValues(temperature, day, 28), RECOVERY_WEIGHTS.wrist_temp, "stable", [20, 45]),
    contributor("spo2", "Кислород в крови", oxygen.get(day) ?? null, previousValues(oxygen, day, 28), RECOVERY_WEIGHTS.spo2, "higher", [50, 100]),
  ];

  if (contributors[2].score == null) missing.push("сон за эту ночь");
  const confidence = confidenceFor(pairedDays.length);
  const mandatoryReady = contributors[0].score != null && contributors[1].score != null;
  return {
    value: mandatoryReady ? weightedScore(contributors) : null,
    asOf: day,
    status: !mandatoryReady ? "insufficient" : pairedDays.length < 14 ? "calibrating" : "ready",
    confidence,
    algorithmVersion: HEALTH_SCORE_ALGORITHM_VERSION,
    contributors,
    missing,
  };
}

export function latestRecoveryResult(metrics: readonly MetricRow[]): HealthScoreResult {
  const hrv = dailySeries([...metrics], "hrv");
  const resting = dailySeries([...metrics], "resting_hr");
  const day = [...hrv.keys()].filter((date) => resting.has(date)).sort().at(-1) ?? null;
  return day
    ? recoveryForDay(metrics, day)
    : { value: null, asOf: null, status: "insufficient", confidence: null, algorithmVersion: HEALTH_SCORE_ALGORITHM_VERSION, contributors: [], missing: ["ВСР", "пульс покоя"] };
}

const KIND_INTENSITY: Record<string, number> = {
  walk: 1.5,
  mobility: 1.5,
  yoga: 1.7,
  strength: 3.2,
  cycling: 3.2,
  swim: 3.5,
  run: 4,
  hiit: 4.5,
};

export function rawWorkoutLoad(workout: ScoreWorkout): number | null {
  const duration = Number(workout.duration_min ?? 0);
  if (duration <= 0) return null;
  const zones = workout.hr_zone_minutes;
  if (zones && Object.values(zones).some((value) => Number(value) > 0)) {
    return ([1, 2, 3, 4, 5] as const).reduce((sum, zone) => sum + Number(zones[`zone${zone}`] ?? 0) * zone, 0);
  }
  if (workout.rpe != null) return duration * clamp(workout.rpe / 10, 0.1, 1) * 5;
  if (workout.avg_hr != null) return duration * clamp(workout.avg_hr / 190, 0.3, 1) * 5;
  return duration * (KIND_INTENSITY[workout.kind ?? ""] ?? 2.5);
}

function percentileRank(values: readonly number[], value: number) {
  if (values.length === 0) return null;
  const below = values.filter((item) => item < value).length;
  const equal = values.filter((item) => item === value).length;
  return round(clamp(((below + equal * 0.5) / values.length) * 100));
}

function workoutLoadByDay(workouts: readonly ScoreWorkout[]) {
  const result = new Map<string, number>();
  for (const workout of workouts) {
    const load = rawWorkoutLoad(workout);
    if (load != null) result.set(workout.performed_on, (result.get(workout.performed_on) ?? 0) + load);
  }
  return result;
}

export function loadForDay(metrics: readonly MetricRow[], workouts: readonly ScoreWorkout[], day: string, today = day): LoadResult {
  const active = dailySeries([...metrics], "active_kcal");
  const steps = dailySeries([...metrics], "steps");
  const exercise = dailySeries([...metrics], "exercise_min");
  const workoutLoads = workoutLoadByDay(workouts);
  const dates = new Set([...active.keys(), ...steps.keys(), ...exercise.keys(), ...workoutLoads.keys()]);
  const historyDays = [...dates].filter((date) => date < day).sort().slice(-42);
  const trainingRaw = workoutLoads.get(day) ?? (workouts.some((workout) => workout.performed_on === day) ? 0 : null);
  const trainingHistory = historyDays.map((date) => workoutLoads.get(date) ?? 0);
  const training = trainingRaw == null || trainingHistory.length < 7 ? null : percentileRank(trainingHistory, trainingRaw);

  const movementValue = active.get(day) ?? steps.get(day) ?? exercise.get(day) ?? null;
  const movementHistory = historyDays.flatMap((date) => {
    const value = active.get(date) ?? steps.get(date) ?? exercise.get(date);
    return value == null ? [] : [value];
  });
  const movement = movementValue == null || movementHistory.length < 7 ? null : percentileRank(movementHistory, movementValue);
  const parts = [
    training == null ? null : { value: training, weight: 0.55 },
    movement == null ? null : { value: movement, weight: 0.45 },
  ].filter((part): part is { value: number; weight: number } => part != null);
  const weight = parts.reduce((sum, part) => sum + part.weight, 0);
  const value = weight === 0 ? null : round(parts.reduce((sum, part) => sum + part.value * part.weight, 0) / weight);
  const baselineDays = Math.max(trainingHistory.length, movementHistory.length);
  const missing = [
    ...(movementValue == null ? ["активные калории или шаги"] : []),
    ...(baselineDays < 7 ? [`${7 - baselineDays} дн. для личной нормы`] : []),
  ];
  const contributors: HealthContributor[] = [
    { key: "training", label: "Тренировки", value: trainingRaw, baseline: median(trainingHistory), score: training, weight: 0.55, impact: impact(training) },
    { key: "movement", label: "Движение", value: movementValue, baseline: median(movementHistory), score: movement, weight: 0.45, impact: impact(movement) },
  ];
  return {
    value,
    training,
    movement,
    partialDay: day === today,
    rawTrainingLoad: trainingRaw,
    asOf: day,
    status: value == null ? "insufficient" : baselineDays < 14 ? "calibrating" : "ready",
    confidence: confidenceFor(baselineDays),
    algorithmVersion: HEALTH_SCORE_ALGORITHM_VERSION,
    contributors,
    missing,
  };
}

function ageOn(birthDate: string, asOf: string) {
  const birth = new Date(`${birthDate}T00:00:00Z`);
  const date = new Date(`${asOf}T00:00:00Z`);
  let age = date.getUTCFullYear() - birth.getUTCFullYear();
  if (date.getUTCMonth() < birth.getUTCMonth() || (date.getUTCMonth() === birth.getUTCMonth() && date.getUTCDate() < birth.getUTCDate())) age -= 1;
  return age;
}

function mean(values: readonly number[]) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

export function healthAgeResult(profile: HealthProfile | null, metrics: readonly MetricRow[], recoveries: readonly HealthScoreResult[], asOf: string): HealthAgeResult {
  const missing: string[] = [];
  if (!profile?.health_age_consent_at) missing.push("согласие на расчёт");
  if (!profile?.birth_date) missing.push("дата рождения");
  const chronologicalAge = profile?.birth_date ? ageOn(profile.birth_date, asOf) : null;
  const from = new Date(Date.parse(`${asOf}T00:00:00Z`) - 29 * 86_400_000).toISOString().slice(0, 10);
  const values = (key: string) => [...dailySeries([...metrics], key)].filter(([day]) => day >= from && day <= asOf).map(([, value]) => value);
  const hasThirtyDayHistory = metrics.some((row) => row.day <= from);
  if (!hasThirtyDayHistory) missing.push("30 дней наблюдений");

  const vo2 = values("vo2max").at(-1) ?? null;
  const resting = mean(values("resting_hr"));
  const cardioScore = vo2 != null ? clamp((vo2 - 20) * 2.5) : resting != null ? clamp(100 - Math.max(0, resting - 45) * 2.2) : null;
  const steps = mean(values("steps"));
  const activityScore = steps == null ? null : clamp((steps / 8_000) * 85);
  const sleepValues = values("sleep_hours").filter((value) => value >= 3 && value <= 14).map((value) => sleepScore(value));
  const sleep = mean(sleepValues);
  const recovery = mean(recoveries.filter((item) => item.asOf != null && item.asOf >= from && item.asOf <= asOf && item.value != null).map((item) => item.value!));
  const bodyFat = values("body_fat").at(-1) ?? null;
  const bmi = values("bmi").at(-1) ?? null;
  const bodyScore = bodyFat != null && (profile?.biological_sex === "female" || profile?.biological_sex === "male")
    ? clamp(100 - Math.abs(bodyFat - (profile.biological_sex === "female" ? 25 : 18)) * 3)
    : bmi != null ? clamp(100 - Math.abs(bmi - 22.5) * 8) : null;

  const contributors: HealthContributor[] = [
    { key: "cardio", label: "Кардиоформа", value: vo2 ?? resting, baseline: null, score: cardioScore, weight: 0.3, impact: impact(cardioScore) },
    { key: "activity", label: "Активность", value: steps, baseline: 8_000, score: activityScore, weight: 0.25, impact: impact(activityScore) },
    { key: "sleep", label: "Сон", value: mean(values("sleep_hours")), baseline: 8, score: sleep, weight: 0.2, impact: impact(sleep) },
    { key: "recovery", label: "Восстановление", value: recovery, baseline: 70, score: recovery, weight: 0.15, impact: impact(recovery) },
    { key: "body", label: "Состав тела", value: bodyFat ?? bmi, baseline: null, score: bodyScore, weight: 0.1, impact: impact(bodyScore) },
  ];
  const available = contributors.filter((item) => item.score != null);
  if (available.length < 3) missing.push(`${3 - available.length} компонента оценки`);
  const permitted = Boolean(profile?.health_age_consent_at && chronologicalAge != null && chronologicalAge >= 18);
  const enough = permitted && hasThirtyDayHistory && available.length >= 3;
  const composite = enough ? weightedScore(contributors) : null;
  const delta = composite == null ? null : clamp((70 - composite) / 4, -10, 10);
  const value = chronologicalAge == null || delta == null ? null : round(chronologicalAge + delta);
  const confidence: HealthScoreResult["confidence"] = value == null ? null : available.length >= 5 && vo2 != null ? "high" : available.length >= 4 ? "medium" : "low";
  const radius = confidence === "high" ? 2 : confidence === "medium" ? 3 : 4;
  return {
    value,
    range: value == null ? null : { min: Math.max(18, value - radius), max: value + radius },
    chronologicalAge,
    asOf,
    status: value == null ? "insufficient" : confidence === "low" ? "calibrating" : "ready",
    confidence,
    algorithmVersion: HEALTH_SCORE_ALGORITHM_VERSION,
    contributors,
    missing,
  };
}
