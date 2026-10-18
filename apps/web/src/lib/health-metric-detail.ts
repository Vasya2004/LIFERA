import { APPLE_METRICS, formatMetric, metricDef } from "@/lib/apple-health";
import { METRICS } from "@/lib/health-catalog";
import { average, baselineOf, dailySeries, recoveryScore, sleepScore, strainScore, type MetricRow, type WorkoutRow } from "@/lib/health-scores";

export type MetricDetail = {
  key: string;
  label: string;
  unit: string;
  decimals: number;
  direction: "higher" | "lower" | "target";
  target?: number;
  aggregate: "average" | "sum";
  description: string;
};

export type DetailPoint = { day: string; value: number | null };
export type PeriodStats = {
  points: DetailPoint[];
  latest: { day: string; value: number } | null;
  average: number | null;
  aggregate: number | null;
  previousAggregate: number | null;
  change: number | null;
  bestDay: { day: string; value: number } | null;
  bestMonth: { month: string; value: number } | null;
  recordedDays: number;
};

const OVERRIDES: Record<string, Partial<MetricDetail>> = {
  steps: { aggregate: "sum", description: "Ежедневная активность: смотрите ритм, лучший день и объём за период." },
  active_kcal: { aggregate: "sum", description: "Активная энергия за день и общий объём движения." },
  exercise_min: { aggregate: "sum", description: "Время с тренировочной интенсивностью за каждый день." },
  sleep_hours: { direction: "target", target: 8, description: "Продолжительность сна, регулярность и дни, наиболее близкие к вашему ориентиру." },
  resting_hr: { direction: "lower", description: "Пульс покоя лучше оценивать по тренду и личной норме, а не по одному измерению." },
  bio_age: { direction: "lower", description: "Наблюдайте за личной динамикой, а не сравнивайте значение с медицинским диагнозом." },
  recovery: { description: "Ориентировочная оценка по пульсу покоя, ВСР и сну. Это не медицинский показатель." },
  strain: { aggregate: "average", description: "Ориентировочная нагрузка по длительности и интенсивности тренировок за день." },
};

const DERIVED: Record<string, MetricDetail> = {
  recovery: { key: "recovery", label: "Восстановление", unit: "%", decimals: 0, direction: "higher", aggregate: "average", description: "Ориентировочная оценка по пульсу покоя, ВСР и сну. Это не медицинский показатель." },
  strain: { key: "strain", label: "Нагрузка", unit: "%", decimals: 0, direction: "higher", aggregate: "average", description: "Ориентировочная нагрузка по длительности и интенсивности тренировок за день." },
};

function localMetric(key: string) {
  return METRICS.find((metric) => metric.key === key) ?? null;
}

export function detailForMetric(key: string): MetricDetail | null {
  if (DERIVED[key]) return DERIVED[key];
  const apple = metricDef(key);
  const local = localMetric(key);
  if (!apple && !local) return null;
  const base: MetricDetail = {
    key,
    label: apple?.label ?? local!.label,
    unit: apple?.unit ?? local!.unit,
    decimals: apple?.decimals ?? (local?.step.includes(".") ? 1 : 0),
    direction: "higher",
    aggregate: "average",
    description: "Динамика показателя за выбранный период и ваш личный ориентир по собственным данным.",
  };
  return { ...base, ...OVERRIDES[key] };
}

export function formatDetailValue(detail: MetricDetail, value: number) {
  const apple = metricDef(detail.key);
  if (apple) return formatMetric(apple, value);
  return value.toLocaleString("ru-RU", { minimumFractionDigits: detail.decimals, maximumFractionDigits: detail.decimals });
}

function daysFor(today: string, count: number, offset = 0): string[] {
  return Array.from({ length: count }, (_, index) => addDays(today, -(count - 1 - index + offset)));
}

function addDays(iso: string, days: number) {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

function aggregate(detail: MetricDetail, values: number[]) {
  if (values.length === 0) return null;
  return detail.aggregate === "sum" ? values.reduce((sum, value) => sum + value, 0) : average(values);
}

function bestBy(detail: MetricDetail, values: Array<{ day: string; value: number }>) {
  if (values.length === 0) return null;
  return [...values].sort((a, b) => {
    if (detail.direction === "lower") return a.value - b.value;
    if (detail.direction === "target") return Math.abs(a.value - (detail.target ?? 0)) - Math.abs(b.value - (detail.target ?? 0));
    return b.value - a.value;
  })[0];
}

function monthCaption(month: string) {
  return new Date(`${month}-01T00:00:00`).toLocaleDateString("ru-RU", { month: "long", year: "numeric" });
}

function bestMonth(detail: MetricDetail, values: Array<{ day: string; value: number }>) {
  const grouped = new Map<string, number[]>();
  for (const point of values) {
    const key = point.day.slice(0, 7);
    grouped.set(key, [...(grouped.get(key) ?? []), point.value]);
  }
  const months = [...grouped].map(([month, points]) => ({ month, value: aggregate(detail, points) ?? 0 }));
  if (months.length === 0) return null;
  const best = bestBy(detail, months.map(({ month, value }) => ({ day: month, value })));
  return best ? { month: monthCaption(best.day), value: best.value } : null;
}

/** Series for ordinary stored metrics plus the two summary cards derived from several sources. */
export function detailSeries(detail: MetricDetail, metrics: MetricRow[], workouts: WorkoutRow[], today: string, days = 90): DetailPoint[] {
  const calendar = daysFor(today, days);
  if (detail.key === "strain") {
    return calendar.map((day) => ({
      day,
      value: strainScore(workouts.filter((workout) => workout.performed_on === day)),
    }));
  }
  if (detail.key === "recovery") {
    const sleep = dailySeries(metrics, "sleep_hours");
    const deep = dailySeries(metrics, "sleep_deep_hours");
    const rem = dailySeries(metrics, "sleep_rem_hours");
    const hrv = dailySeries(metrics, "hrv");
    const resting = dailySeries(metrics, "resting_hr");
    const values: DetailPoint[] = [];
    for (const day of calendar) {
      const earlierHrv = [...hrv].filter(([date]) => date < day).map(([, value]) => value);
      const earlierResting = [...resting].filter(([date]) => date < day).map(([, value]) => value);
      const sleepHours = sleep.get(day) ?? null;
      const restorative = sleepHours != null ? (deep.get(day) ?? 0) + (rem.get(day) ?? 0) : null;
      values.push({
        day,
        value: recoveryScore({
          hrv: hrv.get(day) ?? null,
          restingHr: resting.get(day) ?? null,
          baselineHrv: baselineOf(earlierHrv),
          baselineRestingHr: baselineOf(earlierResting),
          sleep: sleepHours == null ? null : sleepScore(sleepHours, restorative),
        }),
      });
    }
    return values;
  }
  const byDay = dailySeries(metrics, detail.key);
  return calendar.map((day) => ({ day, value: byDay.get(day) ?? null }));
}

export function periodStats(detail: MetricDetail, series: DetailPoint[], period: number): PeriodStats {
  const current = series.slice(-period);
  const previous = series.slice(-period * 2, -period);
  const known = current.flatMap((point) => (point.value == null ? [] : [{ day: point.day, value: point.value }]));
  const previousValues = previous.flatMap((point) => (point.value == null ? [] : [point.value]));
  const aggregateCurrent = aggregate(detail, known.map((point) => point.value));
  const aggregatePrevious = aggregate(detail, previousValues);
  const latest = [...series].reverse().find((point): point is { day: string; value: number } => point.value != null) ?? null;
  return {
    points: current,
    latest,
    average: average(known.map((point) => point.value)),
    aggregate: aggregateCurrent,
    previousAggregate: aggregatePrevious,
    change: aggregateCurrent == null || aggregatePrevious == null ? null : aggregateCurrent - aggregatePrevious,
    bestDay: bestBy(detail, known),
    bestMonth: bestMonth(detail, series.flatMap((point) => (point.value == null ? [] : [{ day: point.day, value: point.value }]))),
    recordedDays: known.length,
  };
}

export function periodCaption(days: number) {
  return days === 7 ? "7 дней" : days === 30 ? "30 дней" : "90 дней";
}

export function comparisonLabel(detail: MetricDetail, change: number | null) {
  if (change == null || Math.abs(change) < 0.0001) return "без заметных изменений";
  const direction = change > 0 ? "выше" : "ниже";
  const good = detail.direction === "lower" ? change < 0 : detail.direction === "target" ? Math.abs(change) < 0.1 : change > 0;
  return `${good ? "лучше" : direction} относительно прошлого периода`;
}

export function allDetailMetrics() {
  return [...APPLE_METRICS.map((metric) => metric.key), ...METRICS.map((metric) => metric.key), ...Object.keys(DERIVED)]
    .filter((key, index, keys) => keys.indexOf(key) === index)
    .map(detailForMetric)
    .filter((detail): detail is MetricDetail => detail !== null);
}
