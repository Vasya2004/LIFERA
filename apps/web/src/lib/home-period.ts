// Период на «Главной»: чистые расчёты для плиток. «Сегодня» сохраняет прежний вид (последнее значение и неделя на графике),
// остальные периоды показывают среднее или сумму за выбранные дни и график за этот период.

import type { SeriesPoint } from "./home";

export type Period = "today" | "7" | "30" | "90";

export const PERIODS: readonly { key: Period; label: string }[] = [
  { key: "today", label: "Сегодня" },
  { key: "7", label: "7 дней" },
  { key: "30", label: "Месяц" },
  { key: "90", label: "90 дней" },
];

export const DEFAULT_PERIOD: Period = "today";

export function parsePeriod(value: unknown): Period {
  return value === "today" || value === "7" || value === "30" || value === "90" ? value : DEFAULT_PERIOD;
}

/** Сколько дней охватывает период (для «Сегодня» один). */
export function periodDays(period: Period): number {
  return period === "today" ? 1 : Number(period);
}

/** Сколько дней показывать на графике: для «Сегодня» неделя, чтобы было с чем сравнить. */
export function chartDays(period: Period): number {
  return period === "today" ? 7 : Number(period);
}

/** Подпись периода для заголовка плитки. */
export function periodCaption(period: Period): string {
  return period === "today" ? "7 дней" : period === "7" ? "7 дней" : period === "30" ? "30 дней" : "90 дней";
}

/** Фраза «за …» для подписей под числом. */
export function periodPhrase(period: Period): string {
  return period === "today" ? "сегодня" : period === "7" ? "за 7 дней" : period === "30" ? "за месяц" : "за 90 дней";
}

/** Сводит длинный ряд к `buckets` столбикам: в каждом среднее по дням, где есть данные (нет данных — null). */
export function bucketSeries(points: readonly SeriesPoint[], buckets: number): (number | null)[] {
  if (points.length <= buckets) return points.map((p) => p.value);
  const out: (number | null)[] = [];
  for (let i = 0; i < buckets; i++) {
    const from = Math.floor((i * points.length) / buckets);
    const to = Math.floor(((i + 1) * points.length) / buckets);
    const values = points.slice(from, to).map((p) => p.value).filter((v): v is number => v !== null);
    out.push(values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);
  }
  return out;
}

/** Сколько столбиков рисовать для периода: недельные ряды по дням, длинные укрупняются. */
export function bucketCount(period: Period): number {
  return period === "30" ? 15 : period === "90" ? 15 : 7;
}

export type Aggregate = { average: number | null; min: number | null; max: number | null; daysWithData: number };

/** Среднее, минимум и максимум по дням, где есть значение. */
export function aggregate(points: readonly SeriesPoint[]): Aggregate {
  const values = points.map((p) => p.value).filter((v): v is number => v !== null);
  if (values.length === 0) return { average: null, min: null, max: null, daysWithData: 0 };
  return { average: values.reduce((a, b) => a + b, 0) / values.length, min: Math.min(...values), max: Math.max(...values), daysWithData: values.length };
}

/**
 * Подписи под столбиками. Для недели буквы дней, для длинных периодов только первая и последняя даты,
 * чтобы подписи не слипались.
 */
export function barLabels(points: readonly SeriesPoint[], period: Period, letter: (day: string) => string, short: (day: string) => string): string[] {
  const count = period === "30" || period === "90" ? bucketCount(period) : points.length;
  if (period === "today" || period === "7") return points.map((p) => letter(p.day));
  const labels = Array.from({ length: count }, () => "");
  if (points.length > 0) {
    labels[0] = short(points[0].day);
    labels[count - 1] = short(points[points.length - 1].day);
  }
  return labels;
}
