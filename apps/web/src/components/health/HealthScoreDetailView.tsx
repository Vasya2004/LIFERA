"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, CalendarClock, Flame, Info, Zap } from "lucide-react";
import HealthPageSkeleton from "@/components/health/HealthPageSkeleton";
import HealthAgeProfileForm from "@/components/health/HealthAgeProfileForm";
import { AreaChart, Empty, GlassPanel } from "@/components/home/HomeWidgets";
import { useHealthMetricsLong, useHealthProfile, useWorkouts } from "@/hooks/useHealth";
import { healthAgeResult, loadForDay, recoveryForDay, type HealthContributor, type HealthScoreResult } from "@/lib/health-score-engine";
import { todayISO } from "@/lib/doit-dates";

type Mode = "recovery" | "load" | "health-age";

const COPY = {
  recovery: { title: "Восстановление", description: "Готовность организма по личной динамике ВСР, пульса покоя и сна.", Icon: Zap },
  load: { title: "Нагрузка", description: "Суммарное движение и тренировочная работа относительно вашего обычного ритма.", Icon: Flame },
  "health-age": { title: "Возраст здоровья", description: "Ориентировочная wellness-оценка по нескольким сторонам здоровья, а не медицинский биологический возраст.", Icon: CalendarClock },
} as const;

function isoDay(offset: number, today: string) {
  return new Date(Date.parse(`${today}T00:00:00Z`) - offset * 86_400_000).toISOString().slice(0, 10);
}

function confidenceLabel(value: HealthScoreResult["confidence"]) {
  return value === "high" ? "высокая" : value === "medium" ? "средняя" : value === "low" ? "предварительная" : "нет оценки";
}

function stateLabel(score: number) {
  return score >= 70 ? "Высокий уровень" : score >= 40 ? "Умеренный уровень" : "Низкий уровень";
}

function ContributorCard({ item }: { item: HealthContributor }) {
  const tone = item.impact === "positive" ? "text-[var(--h-ok)]" : item.impact === "negative" ? "text-[var(--h-danger)]" : "h-sub";
  return (
    <div className="rounded-[1.2rem] border border-[var(--h-border)] bg-[var(--h-chip)] p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium">{item.label}</p>
        <span className={`text-xs ${tone}`}>{item.score == null ? "нет данных" : `${item.score} / 100`}</span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--h-dim)]">
        <span className="block h-full rounded-full bg-[var(--h-accent)] transition-[width]" style={{ width: `${item.score ?? 0}%` }} />
      </div>
      <p className="h-sub mt-2 text-[11px]">Вес в оценке: {Math.round(item.weight * 100)}%{item.baseline != null ? ` · личная норма ${Math.round(item.baseline * 10) / 10}` : ""}</p>
    </div>
  );
}

export default function HealthScoreDetailView({ mode }: { mode: Mode }) {
  const metricsQuery = useHealthMetricsLong();
  const workoutsQuery = useWorkouts();
  const profileQuery = useHealthProfile();
  const [period, setPeriod] = useState(30);
  const today = todayISO();
  const metrics = useMemo(() => metricsQuery.data ?? [], [metricsQuery.data]);
  const workouts = useMemo(() => workoutsQuery.data ?? [], [workoutsQuery.data]);
  const profile = profileQuery.data?.[0] ?? null;
  const dates = useMemo(() => Array.from({ length: 90 }, (_, index) => isoDay(89 - index, today)), [today]);
  const recoveries = useMemo(() => dates.map((day) => recoveryForDay(metrics, day)), [dates, metrics]);
  const latestRecovery = [...recoveries].reverse().find((item) => item.value != null) ?? recoveries.at(-1)!;
  const loads = useMemo(() => dates.map((day) => loadForDay(metrics, workouts, day, today)), [dates, metrics, workouts, today]);
  const latestLoad = loads.at(-1)!;
  const age = healthAgeResult(profile, metrics, recoveries, today);
  const result = mode === "recovery" ? latestRecovery : mode === "load" ? latestLoad : age;
  const copy = COPY[mode];
  const Icon = copy.Icon;
  const trend = (mode === "recovery" ? recoveries : mode === "load" ? loads : [])
    .slice(-period)
    .flatMap((item) => item.value == null ? [] : [item.value]);
  const loading = metricsQuery.isLoading || workoutsQuery.isLoading || (mode === "health-age" && profileQuery.isLoading);

  if (loading) return <HealthPageSkeleton />;

  return (
    <div className="w-full space-y-4 pb-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/health" className="h-sub inline-flex items-center gap-1 text-sm hover:text-[var(--h-text)]"><ArrowLeft size={15} /> Здоровье</Link>
          <h1 className="mt-2 text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">{copy.title}</h1>
          <p className="h-sub mt-1 max-w-2xl text-sm">{copy.description}</p>
        </div>
        {mode !== "health-age" && <div className="flex rounded-full border border-[var(--h-border)] bg-[var(--h-chip)] p-1">{[7, 30, 90].map((days) => <button key={days} type="button" onClick={() => setPeriod(days)} className={`rounded-full px-3 py-1.5 text-sm ${period === days ? "bg-[var(--h-pill-bg)] text-[var(--h-pill-text)]" : "h-sub"}`}>{days} дн.</button>)}</div>}
      </header>

      {(metricsQuery.isError || workoutsQuery.isError) && <p className="rounded-2xl border border-red-300/60 bg-red-500/15 px-4 py-2 text-sm">Не удалось обновить часть данных. Показаны последние сохранённые значения.</p>}

      <section className="h-glass overflow-hidden p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="h-sub text-sm">{result.asOf ? `Данные на ${new Date(`${result.asOf}T00:00:00`).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}` : "Оценка пока не готова"}</p>
            {result.value == null ? <p className="mt-3 text-[28px] font-light">Недостаточно данных</p> : <p className="mt-2 text-[44px] font-light leading-none">{mode === "health-age" ? `≈ ${result.value} лет` : `${result.value}%`}</p>}
            {result.value != null && <p className="mt-3 text-sm">{mode === "health-age" && age.range ? `Диапазон ${age.range.min}–${age.range.max} лет` : stateLabel(result.value)} · уверенность {confidenceLabel(result.confidence)}</p>}
          </div>
          <span className="h-tile h-12 w-12"><Icon size={23} strokeWidth={1.7} /></span>
        </div>
        {trend.length > 0 && <AreaChart values={trend} className="mt-7 h-36 w-full overflow-visible" />}
        {mode === "load" && latestLoad.partialDay && <p className="h-sub mt-3 text-xs">Сегодняшний день ещё продолжается — значение будет расти вместе с активностью.</p>}
      </section>

      {mode === "health-age" && !profile?.health_age_consent_at && (
        <GlassPanel icon={CalendarClock} title="Подготовить расчёт">
          {profileQuery.isError ? <Empty>Сначала нужно применить подготовленную миграцию профиля здоровья.</Empty> : <HealthAgeProfileForm profile={profile} />}
        </GlassPanel>
      )}

      <section>
        <h2 className="mb-3 px-1 text-lg font-medium">Из чего складывается оценка</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{result.contributors.map((item) => <ContributorCard key={item.key} item={item} />)}</div>
      </section>

      {result.missing.length > 0 && <GlassPanel icon={Info} title={result.status === "calibrating" ? "Калибровка" : "Что ещё нужно"}><ul className="space-y-2 text-sm">{result.missing.map((item) => <li key={item} className="flex gap-2"><span className="text-[var(--h-accent)]">•</span><span>{item}</span></li>)}</ul></GlassPanel>}

      <p className="h-sub px-1 text-xs">Оценка помогает наблюдать личную динамику, не диагностирует заболевания и не заменяет консультацию врача.</p>
    </div>
  );
}
