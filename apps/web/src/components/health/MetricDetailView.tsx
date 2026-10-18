"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { ArrowLeft, CalendarDays, ChartNoAxesCombined, Trophy } from "lucide-react";
import HealthPageSkeleton from "@/components/health/HealthPageSkeleton";
import { Empty, GlassPanel } from "@/components/home/HomeWidgets";
import { useHealthMetricsLong, useWorkouts } from "@/hooks/useHealth";
import { areaPath, linePoints, smoothPath } from "@/lib/home-charts";
import { comparisonLabel, detailForMetric, detailSeries, formatDetailValue, periodCaption, periodStats } from "@/lib/health-metric-detail";
import { todayISO } from "@/lib/doit-dates";

const PERIODS = [7, 30, 90];

function formatDay(day: string) {
  return new Date(`${day}T00:00:00`).toLocaleDateString("ru-RU", { day: "numeric", month: "short" }).replace(".", "");
}

function unitValue(value: number, detail: NonNullable<ReturnType<typeof detailForMetric>>) {
  return `${formatDetailValue(detail, value)}${detail.unit ? ` ${detail.unit}` : ""}`;
}

function MetricTrend({ values, label }: { values: Array<number | null>; label: string }) {
  const id = useId();
  const width = 640;
  const height = 190;
  const points = linePoints(values, width, height, 13);
  const last = points.at(-1);
  if (points.length < 2) return <div className="h-48 pt-20"><Empty>Недостаточно точек для графика.</Empty></div>;

  return (
    <div className="relative mt-6 h-48">
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="h-full w-full overflow-visible" role="img" aria-label={`${label}: динамика за выбранный период`}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--h-accent-2)" stopOpacity="0.42" />
            <stop offset="1" stopColor="var(--h-accent-2)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.2, 0.5, 0.8].map((position) => <line key={position} x1="0" x2={width} y1={height * position} y2={height * position} stroke="var(--h-border)" strokeDasharray="3 6" />)}
        <path d={areaPath(points, height)} fill={`url(#${id})`} />
        <path d={smoothPath(points)} fill="none" stroke="var(--h-accent)" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {last && <circle cx={last.x} cy={last.y} r="5" fill="var(--h-text)" stroke="var(--h-accent)" strokeWidth="3" vectorEffect="non-scaling-stroke" />}
      </svg>
    </div>
  );
}

function Stat({ label, value, caption }: { label: string; value: string; caption?: string }) {
  return (
    <div className="rounded-[1.2rem] border border-[var(--h-border)] bg-[var(--h-chip)] px-4 py-3">
      <p className="h-sub text-[11px]">{label}</p>
      <p className="mt-1 truncate text-[19px] font-light tabular-nums">{value}</p>
      {caption && <p className="h-sub mt-1 text-[11px]">{caption}</p>}
    </div>
  );
}

export default function MetricDetailView({ metricKey }: { metricKey: string }) {
  const detail = detailForMetric(metricKey);
  const [period, setPeriod] = useState(30);
  const metricsQuery = useHealthMetricsLong();
  const workoutsQuery = useWorkouts();
  const today = todayISO();

  if (!detail) {
    return (
      <div className="space-y-4">
        <Link href="/health" className="h-sub inline-flex items-center gap-1 text-sm hover:text-[var(--h-text)]"><ArrowLeft size={15} /> Здоровье</Link>
        <h1 className="text-[28px] font-medium">Показатель не найден</h1>
      </div>
    );
  }

  if (metricsQuery.isLoading || workoutsQuery.isLoading) return <HealthPageSkeleton />;

  const series = detailSeries(detail, metricsQuery.data ?? [], workoutsQuery.data ?? [], today);
  const stats = periodStats(detail, series, period);
  const history = [...series].reverse().filter((point): point is { day: string; value: number } => point.value !== null).slice(0, 6);
  const bestDayLabel = detail.direction === "lower" ? "Минимум" : detail.direction === "target" ? `Ближе к ${detail.target} ${detail.unit}` : "Лучший день";
  const comparison = comparisonLabel(detail, stats.change);

  return (
    <div className="mx-auto w-full max-w-[120rem] space-y-4 pb-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/health" className="h-sub inline-flex items-center gap-1 text-sm transition-colors hover:text-[var(--h-text)]"><ArrowLeft size={15} /> Здоровье</Link>
          <h1 className="mt-2 text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">{detail.label}</h1>
          <p className="h-sub mt-1 max-w-2xl text-sm">{detail.description}</p>
        </div>
        <div className="flex rounded-full border border-[var(--h-border)] bg-[var(--h-chip)] p-1" aria-label="Период статистики">
          {PERIODS.map((days) => (
            <button key={days} type="button" onClick={() => setPeriod(days)} className={`rounded-full px-3 py-1.5 text-sm transition-colors ${period === days ? "bg-[var(--h-pill-bg)] text-[var(--h-pill-text)]" : "h-sub hover:text-[var(--h-text)]"}`}>
              {periodCaption(days)}
            </button>
          ))}
        </div>
      </header>

      {metricsQuery.isError && <p className="rounded-2xl border border-red-300/60 bg-red-500/15 px-4 py-2 text-sm">Не удалось обновить часть данных. Показаны последние сохранённые значения.</p>}

      {stats.latest == null ? (
        <div className="h-glass p-7 text-center"><Empty>По этому показателю пока нет данных.</Empty><Link href="/health/metrics" className="mt-3 inline-block text-sm font-medium text-[var(--h-accent)]">Открыть все показатели</Link></div>
      ) : (
        <>
          <section className="h-glass overflow-hidden p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="h-sub text-sm">Последнее значение · {formatDay(stats.latest.day)}</p>
                <p className="mt-2 text-[42px] font-light leading-none tracking-tight sm:text-[52px]">{unitValue(stats.latest.value, detail)}</p>
                <p className="mt-3 text-sm"><span className={stats.change != null && ((detail.direction === "lower" && stats.change < 0) || (detail.direction !== "lower" && stats.change > 0)) ? "text-[var(--h-ok)]" : "h-sub"}>{comparison}</span>{stats.change != null && ` · ${stats.change > 0 ? "+" : ""}${unitValue(Math.abs(stats.change), detail)}`}</p>
              </div>
              <div className="h-tile h-11 w-11"><ChartNoAxesCombined size={22} strokeWidth={1.7} /></div>
            </div>
            <MetricTrend values={stats.points.map((point) => point.value)} label={detail.label} />
            <div className="h-sub flex justify-between text-[11px]"><span>{formatDay(stats.points[0]?.day ?? today)}</span><span>{formatDay(stats.points.at(-1)?.day ?? today)}</span></div>
          </section>

          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label={detail.aggregate === "sum" ? "Всего за период" : "В среднем"} value={stats.aggregate == null ? "—" : unitValue(stats.aggregate, detail)} caption={periodCaption(period)} />
            <Stat label={bestDayLabel} value={stats.bestDay == null ? "—" : unitValue(stats.bestDay.value, detail)} caption={stats.bestDay ? formatDay(stats.bestDay.day) : undefined} />
            <Stat label="Лучший месяц" value={stats.bestMonth == null ? "—" : unitValue(stats.bestMonth.value, detail)} caption={stats.bestMonth?.month} />
            <Stat label="Регулярность" value={`${stats.recordedDays} из ${period}`} caption="дней с данными" />
          </section>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
            <GlassPanel icon={Trophy} title="Личный контекст" period={periodCaption(period)}>
              <div className="space-y-3 text-sm">
                <p>{stats.average == null ? "Недостаточно данных для средней величины." : `Среднее значение — ${unitValue(stats.average, detail)}.`}</p>
                <p className="h-sub">{stats.previousAggregate == null ? "Добавьте данные и за предыдущий период — появится сравнение." : `Предыдущий период: ${unitValue(stats.previousAggregate, detail)}.`}</p>
              </div>
            </GlassPanel>
            <GlassPanel icon={CalendarDays} title="Последние записи">
              <ul className="divide-y divide-[var(--h-border)]">
                {history.map((point) => <li key={point.day} className="flex items-center justify-between gap-3 py-2 text-sm"><span className="h-sub">{formatDay(point.day)}</span><span className="tabular-nums">{unitValue(point.value, detail)}</span></li>)}
              </ul>
            </GlassPanel>
          </div>

          <p className="h-sub px-1 text-xs">Статистика помогает наблюдать личную динамику и не заменяет консультацию врача.</p>
        </>
      )}
    </div>
  );
}
