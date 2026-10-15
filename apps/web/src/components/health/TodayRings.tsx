"use client";

import { useMemo } from "react";
import Link from "next/link";
import RingGauge from "@/components/health/RingGauge";
import { addDaysISO } from "@/lib/habitly";
import { buildContext, coaching, periodSummary, todaySummary } from "@/lib/health-today";
import { formatHours, type MetricRow, type WorkoutRow } from "@/lib/health-scores";
import { periodDays, type Period } from "@/lib/home-period";

const COACH_PERIOD = { "7": "week", "30": "month", "90": "quarter" } as const;
const TITLE: Record<Period, string> = { today: "Сегодня", "7": "Среднее за 7 дней", "30": "Среднее за месяц", "90": "Среднее за 90 дней" };

type MiniStat = { label: string; value: string; unit?: string; sub?: string; tone?: "up" | "down" };

function Mini({ stat }: { stat: MiniStat }) {
  return (
    <div className="min-w-0 rounded-2xl border border-[var(--h-border)] bg-[var(--h-chip)] px-3 py-2.5">
      <p className="h-sub text-[10px] leading-tight">{stat.label}</p>
      <p className="mt-1 text-[18px] font-light leading-none">
        {stat.value}
        {stat.unit && <span className="h-sub ml-1 text-[11px]">{stat.unit}</span>}
      </p>
      {stat.sub && <p className={`truncate text-[10px] ${stat.tone === "up" ? "text-[var(--h-ok)]" : stat.tone === "down" ? "text-[var(--h-danger)]" : "h-sub"}`}>{stat.sub}</p>}
    </div>
  );
}

/**
 * Сегодня в здоровье: три кольца (Нагрузка, Восстановление, Сон), мини-плитки и короткий совет.
 * Для периодов 7, 30 и 90 дней показывает средние значения. Данные считаются по уже загруженным строкам.
 */
export default function TodayRings({
  metrics,
  workouts,
  today,
  period,
  extraStats = [],
  href,
}: {
  metrics: MetricRow[];
  workouts: WorkoutRow[];
  today: string;
  period: Period;
  /** Дополнительные мини-плитки (например, число тренировок за 30 дней). */
  extraStats?: MiniStat[];
  /** Если задан, кольца ведут на эту страницу. */
  href?: string;
}) {
  const ctx = useMemo(() => buildContext(metrics, workouts), [metrics, workouts]);
  const isToday = period === "today";
  const days = periodDays(period);
  const summary = useMemo(() => (isToday ? todaySummary(ctx, today) : periodSummary(ctx, today, days)), [ctx, today, isToday, days]);
  // для 90 дней данных за прошлый такой же период нет: сравнение только для 7 и 30
  const previous = useMemo(() => (!isToday && days <= 30 ? periodSummary(ctx, addDaysISO(today, -days), days) : null), [ctx, today, isToday, days]);
  const text = coaching({ summary, period: isToday ? "today" : COACH_PERIOD[period as "7" | "30" | "90"], previous });

  const sleepStale = isToday && summary.sleepDay !== null && summary.sleepDay !== today;
  const sleepSub = summary.sleepHours != null ? `${formatHours(summary.sleepHours)}${sleepStale ? " · вчера" : ""}` : undefined;

  const hrvDelta = summary.hrv != null && summary.hrvBaseline ? Math.round((summary.hrv / summary.hrvBaseline - 1) * 100) : null;
  const stats: MiniStat[] = [
    { label: "Вариабельность пульса", value: summary.hrv != null ? `${Math.round(summary.hrv)}` : "нет данных", unit: summary.hrv != null ? "мс" : undefined, sub: hrvDelta !== null ? `${hrvDelta >= 0 ? "+" : "−"}${Math.abs(hrvDelta)}% к норме` : undefined, tone: hrvDelta === null ? undefined : hrvDelta >= 0 ? "up" : "down" },
    { label: "Пульс покоя", value: summary.restingHr != null ? `${Math.round(summary.restingHr)}` : "нет данных", unit: summary.restingHr != null ? "уд/мин" : undefined },
    ...extraStats,
  ];

  const rings = (
    <div className="grid grid-cols-3">
      <div className="px-1.5 sm:px-3">
        <RingGauge value={summary.strain > 0 || summary.recovery !== null ? summary.strain : null} colors={["#ffd27a", "#f59e0b"]} label="Нагрузка" hatchTo={isToday ? summary.strainTarget : null} delay={0} />
      </div>
      <div className="border-l border-[var(--h-line)] px-1.5 sm:px-3">
        <RingGauge value={summary.recovery} colors={["#d6f06a", "#31c46b"]} label="Восстановление" delay={120} />
      </div>
      <div className="border-l border-[var(--h-line)] px-1.5 sm:px-3">
        <RingGauge value={summary.sleep} colors={["#a9c4ff", "#6a5cff"]} label="Сон" sub={sleepSub} delay={240} />
      </div>
    </div>
  );

  return (
    <section className="h-glass h-rise p-4 sm:p-5">
      <p className="h-sub mb-3 text-[10px] font-medium uppercase tracking-[0.14em]">{TITLE[period]}</p>
      {href ? (
        <Link href={href} className="block" aria-label="Открыть «Здоровье»">
          {rings}
        </Link>
      ) : (
        rings
      )}

      <div className={`mt-4 grid gap-2.5 ${stats.length >= 4 ? "grid-cols-2 sm:grid-cols-4" : stats.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
        {stats.map((stat) => (
          <Mini key={stat.label} stat={stat} />
        ))}
      </div>

      <div className="mt-4 border-t border-[var(--h-line)] pt-3">
        <p className="h-sub text-[10px] font-medium uppercase tracking-[0.14em]">Коучинг</p>
        <p className="mt-1.5 text-[15px] leading-relaxed">{text}</p>
      </div>
    </section>
  );
}
