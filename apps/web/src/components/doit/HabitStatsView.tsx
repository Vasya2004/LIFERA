"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarDays, CheckCheck, Flame, Lightbulb, ListChecks, Sparkles, TrendingUp } from "lucide-react";
import TrendChart, { type TrendPoint } from "@/components/doit/TrendChart";
import PageHeader from "@/components/ui/PageHeader";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import { Bars, CountUp, Empty, GlassPanel } from "@/components/home/HomeWidgets";
import { WEEKDAY_LABELS } from "@/lib/doit-dates";
import { habitColorFor } from "@/lib/habitly";
import {
  PERIOD_LABELS,
  type Period,
  habitRows,
  heatmap,
  insights,
  periodRanges,
  summarize,
  trendSeries,
  weekdayRates,
} from "@/lib/habit-stats";
import type { DailyHabit, DailyHabitLog } from "@/lib/doit/database.types";

const PERIODS: Period[] = ["week", "month", "year"];
const PERIOD_CAPTION: Record<Period, string> = { week: "7 дней", month: "30 дней", year: "365 дней" };
const HEATMAP_WEEKS = 20;
// Подписи столбиков: пн … вс
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const percent = (n: number) => `${Math.round(n * 100)}%`;
const whole = (n: number) => String(Math.round(n));

export default function HabitStatsView({ habits, logs, today, historyFrom }: { habits: DailyHabit[]; logs: DailyHabitLog[]; today: string; historyFrom: string }) {
  const [period, setPeriod] = useState<Period>("month");

  const active = useMemo(() => habits.filter((h) => !h.is_archived), [habits]);
  const ranges = periodRanges(today, period);

  const summary = useMemo(() => summarize(active, logs, ranges.from, ranges.to), [active, logs, ranges.from, ranges.to]);
  // Прошлый период сравниваем, только если он целиком попал в загруженную историю
  const prevRate = useMemo(
    () => (ranges.prevFrom >= historyFrom ? summarize(active, logs, ranges.prevFrom, ranges.prevTo).rate : null),
    [active, logs, ranges.prevFrom, ranges.prevTo, historyFrom],
  );
  const rows = useMemo(() => habitRows(active, logs, ranges.from, ranges.to), [active, logs, ranges.from, ranges.to]);
  const weekdays = useMemo(() => weekdayRates(summary.days), [summary]);
  const trend = useMemo(() => trendSeries(summary.days, period), [summary, period]);
  const trendPoints = useMemo<TrendPoint[]>(
    () =>
      trend.map((value, i) => {
        const day = summary.days[period === "year" ? i * 7 : i]?.date ?? "";
        return { value, label: day ? new Date(`${day}T00:00:00Z`).toLocaleDateString("ru-RU", { day: "numeric", month: "short", timeZone: "UTC" }).replace(".", "") : "" };
      }),
    [trend, summary, period],
  );
  const map = useMemo(() => heatmap(active, logs, today, HEATMAP_WEEKS), [active, logs, today]);
  const notes = useMemo(() => insights({ summary, prevRate, rows, weekdays }), [summary, prevRate, rows, weekdays]);
  const bestStreak = rows.reduce((max, r) => Math.max(max, r.best), 0);

  const delta = summary.rate !== null && prevRate !== null ? Math.round((summary.rate - prevRate) * 100) : null;
  const sortedRows = [...rows].sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1));

  return (
    <div className="text-[var(--h-text)]">
      <PageHeader title="Статистика привычек" subtitle="Расписание учитывается: невыполненным считается только то, что было запланировано.">
        <Link href="/doit/dashboard" className="h-chip gap-1.5 px-4 py-2 text-sm font-medium transition-transform active:scale-95">
          <ArrowLeft size={16} />
          <span className="hidden sm:inline">К привычкам</span>
        </Link>
      </PageHeader>

      <div className="mb-4 h-rise">
        <SegmentedTabs ariaLabel="Период" items={PERIODS.map((p) => ({ key: p, label: PERIOD_LABELS[p] }))} activeKey={period} onChange={(key) => setPeriod(key as Period)} />
      </div>

      {active.length === 0 ? (
        <GlassPanel icon={ListChecks} title="Пока нечего считать">
          <Empty>Добавьте привычки и отмечайте их: статистика появится сама.</Empty>
        </GlassPanel>
      ) : (
        <div key={period} className="grid grid-cols-2 gap-4 lg:grid-cols-12">
          <GlassPanel icon={CheckCheck} title="Выполнение" period={PERIOD_CAPTION[period]} className="col-span-2 lg:col-span-3" delay={0}>
            <p className="text-[34px] font-light leading-none">
              {summary.rate === null ? "—" : <CountUp value={summary.rate * 100} format={(n) => `${Math.round(n)}%`} />}
            </p>
            <p className="h-sub mt-2 text-xs">
              {delta === null ? "прошлый период не с чем сравнить" : delta === 0 ? "как в прошлый период" : `${delta > 0 ? "+" : "−"}${Math.abs(delta)} п.п. к прошлому периоду`}
            </p>
          </GlassPanel>

          <GlassPanel icon={ListChecks} title="Отметок" period={PERIOD_CAPTION[period]} className="col-span-2 lg:col-span-3" delay={50}>
            <p className="text-[34px] font-light leading-none">
              <CountUp value={summary.done} format={whole} />
              <span className="h-sub ml-1.5 text-sm">из {summary.scheduled}</span>
            </p>
            <p className="h-sub mt-2 text-xs">запланированных выполнено</p>
          </GlassPanel>

          <GlassPanel icon={Sparkles} title="Идеальные дни" period={PERIOD_CAPTION[period]} className="lg:col-span-3" delay={100}>
            <p className="text-[34px] font-light leading-none">
              <CountUp value={summary.perfectDays} format={whole} />
            </p>
            <p className="h-sub mt-2 text-xs">из {summary.activeDays} дней с планом</p>
          </GlassPanel>

          <GlassPanel icon={Flame} title="Лучшая серия" className="lg:col-span-3" delay={150}>
            <p className="text-[34px] font-light leading-none">
              <CountUp value={bestStreak} format={whole} />
            </p>
            <p className="h-sub mt-2 text-xs">дней подряд по расписанию</p>
          </GlassPanel>

          <GlassPanel icon={TrendingUp} title="Динамика" period={period === "year" ? "по неделям" : "по дням"} className="col-span-2 lg:col-span-8" delay={200}>
            {trend.filter((v) => v !== null).length < 2 ? <Empty>мало данных для графика</Empty> : <TrendChart points={trendPoints} />}
          </GlassPanel>

          <GlassPanel icon={CalendarDays} title="По дням недели" className="col-span-2 lg:col-span-4" delay={250}>
            {weekdays.every((w) => w.rate === null) ? (
              <Empty />
            ) : (
              <Bars
                values={WEEK_ORDER.map((d) => weekdays[(d + 6) % 7].rate)}
                labels={WEEK_ORDER.map((d) => WEEKDAY_LABELS[d])}
                highlightLast={false}
              />
            )}
          </GlassPanel>

          <GlassPanel icon={ListChecks} title="Привычки" period="доля выполнения" className="col-span-2 lg:col-span-8" delay={300}>
            <ul className="flex flex-col gap-3">
              {sortedRows.map((row, i) => {
                const color = habitColorFor(active.find((h) => h.id === row.id)?.color);
                return (
                  <li key={row.id} className="text-sm">
                    <div className="mb-1 flex items-center gap-2">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color.start }} />
                      <span className="min-w-0 flex-1 truncate">{row.title}</span>
                      <span className="h-sub text-xs">{row.scheduled === 0 ? "нет плана" : `${row.done}/${row.scheduled}`}</span>
                      <span className="w-11 text-right font-medium tabular-nums">{row.rate === null ? "—" : percent(row.rate)}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--h-dim)]">
                        <span
                          className="h-grow block h-full origin-left rounded-full"
                          style={{ ["--i" as string]: i, width: `${Math.round((row.rate ?? 0) * 100)}%`, background: `linear-gradient(90deg, ${color.start}, ${color.end})`, transformOrigin: "left", animationName: "h-bar-x", animationDelay: `${300 + i * 90}ms` }}
                        />
                      </span>
                      <span className="h-sub inline-flex w-24 shrink-0 items-center justify-end gap-1 text-[11px]">
                        <Flame size={12} /> {row.current} · рекорд {row.best}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </GlassPanel>

          <GlassPanel icon={Lightbulb} title="Выводы" className="col-span-2 lg:col-span-4" delay={350}>
            {notes.length === 0 ? (
              <Empty>Пока мало данных для выводов. Отмечайте привычки несколько недель.</Empty>
            ) : (
              <ul className="flex flex-col gap-3 text-sm leading-6">
                {notes.map((note) => (
                  <li key={note} className="flex gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: "var(--h-accent)" }} />
                    {note}
                  </li>
                ))}
              </ul>
            )}
          </GlassPanel>

          <GlassPanel icon={CalendarDays} title="Последние 20 недель" period="доля выполненного по дням" className="col-span-2 lg:col-span-12" delay={400}>
            <div className="grid grid-flow-col grid-rows-7 gap-1 sm:gap-1.5" style={{ gridTemplateColumns: `repeat(${HEATMAP_WEEKS}, minmax(0, 1fr))` }} role="img" aria-label="Выполнение привычек по дням за 20 недель">
              {map.flat().map((cell) => (
                <span
                  key={cell.date}
                  title={cell.future ? undefined : `${cell.date}: ${cell.rate === null ? "нет плана" : percent(cell.rate)}`}
                  className="h-4 rounded-[5px] sm:h-5"
                  style={{
                    background:
                      cell.future || cell.rate === null
                        ? "transparent"
                        : cell.rate === 0
                          ? "var(--h-dim)"
                          : `color-mix(in srgb, var(--h-accent) ${Math.round(30 + cell.rate * 70)}%, var(--h-dim))`,
                    border: cell.future ? "1px dashed var(--h-line)" : undefined,
                  }}
                />
              ))}
            </div>
          </GlassPanel>
        </div>
      )}
    </div>
  );
}
