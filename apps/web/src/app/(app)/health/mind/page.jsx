'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Brain, HeartHandshake, Leaf, Plus, Sparkles, Wind } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import { MindfulnessPracticeForm } from '@/components/health/HealthForms';
import { Bars, Empty, GlassPanel } from '@/components/home/HomeWidgets';
import { useHealthMetrics } from '@/hooks/useHealth';
import { dailySeries } from '@/lib/health-scores';
import { daysAgoISO, todayISO } from '@/lib/doit-dates';
import { weekdayLetter } from '@/lib/home';

const PRACTICES = [
  { title: 'Медитация', detail: 'Несколько минут внимания к дыханию', minutes: 10, icon: Sparkles },
  { title: 'Дыхание', detail: 'Мягкая пауза, чтобы снизить напряжение', minutes: 3, icon: Wind },
  { title: 'Прогулка без телефона', detail: 'Вернуть внимание в настоящий момент', minutes: 15, icon: Leaf },
];

function currentStreak(minutesByDay, today) {
  let streak = 0;
  for (let offset = 0; offset < 365; offset += 1) {
    const day = daysAgoISO(offset);
    if ((minutesByDay.get(day) ?? 0) <= 0) {
      if (offset === 0 && day === today) continue;
      break;
    }
    streak += 1;
  }
  return streak;
}

export default function MentalHealthPage() {
  const metricsQuery = useHealthMetrics();
  const [practice, setPractice] = useState(null);
  const metrics = metricsQuery.data ?? [];
  const today = todayISO();
  const minutesByDay = dailySeries(metrics, 'mindfulness_minutes');
  const stressByDay = dailySeries(metrics, 'stress_level');
  const minutesToday = minutesByDay.get(today) ?? 0;
  const stressToday = stressByDay.get(today) ?? null;
  const week = Array.from({ length: 7 }, (_, index) => daysAgoISO(6 - index));
  const values = week.map((day) => minutesByDay.get(day) ?? 0);
  const totalWeek = values.reduce((sum, value) => sum + value, 0);
  const streak = currentStreak(minutesByDay, today);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/health" className="h-sub inline-flex items-center gap-1 text-sm transition-colors hover:text-[var(--h-text)]"><ArrowLeft size={15} /> Здоровье</Link>
          <h1 className="mt-2 text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">Ментальное здоровье</h1>
          <p className="h-sub mt-1 text-sm">Небольшие практики, чтобы замечать своё состояние и бережно восстанавливаться.</p>
        </div>
        <button type="button" onClick={() => setPractice(PRACTICES[0])} className="h-chip px-4 py-2 text-sm font-medium transition-transform active:scale-95"><Plus size={15} /> Добавить практику</button>
      </header>

      {metricsQuery.isError && <p className="rounded-2xl border border-red-300/60 bg-red-500/15 px-4 py-2 text-sm">Не удалось загрузить данные. Обновите страницу.</p>}

      {metricsQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2" aria-busy="true"><div className="home-skeleton-shimmer h-56 rounded-[1.35rem]" /><div className="home-skeleton-shimmer h-56 rounded-[1.35rem]" /></div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <GlassPanel icon={Brain} title="Сегодня" period={minutesToday > 0 ? `${minutesToday} мин` : undefined}>
              <p className="text-[26px] font-light leading-none">{stressToday == null ? 'Как вы?' : `${stressToday} / 5`}</p>
              <p className="h-sub mt-2 text-sm">{stressToday == null ? 'Отметьте состояние — это займёт несколько секунд.' : stressToday <= 2 ? 'Похоже, сейчас есть немного пространства для себя.' : stressToday === 3 ? 'Небольшая пауза может помочь вернуть фокус.' : 'Попробуйте дать себе короткую передышку.'}</p>
              <button type="button" onClick={() => setPractice(PRACTICES[1])} className="mt-4 text-sm font-medium underline-offset-4 hover:underline">Отметить состояние или практику</button>
            </GlassPanel>
            <GlassPanel icon={HeartHandshake} title="Ритм практик" period={streak > 0 ? `${streak} дн. подряд` : undefined}>
              {totalWeek > 0 ? <Bars values={values} labels={week.map(weekdayLetter)} /> : <Empty>Первая короткая практика уже создаст ваш личный ритм.</Empty>}
              {totalWeek > 0 && <p className="h-sub mt-3 text-sm">За последние 7 дней: {totalWeek} мин.</p>}
            </GlassPanel>
          </div>

          <section>
            <div className="mb-3 flex items-end justify-between gap-3"><div><h2 className="text-lg font-medium">Что попробовать сейчас</h2><p className="h-sub mt-1 text-sm">Выберите то, на что есть силы именно сегодня.</p></div></div>
            <div className="grid gap-3 md:grid-cols-3">
              {PRACTICES.map((item) => {
                const Icon = item.icon;
                return <button key={item.title} type="button" onClick={() => setPractice(item)} className="h-glass group p-4 text-left transition-transform hover:-translate-y-0.5 active:scale-[0.99]">
                  <span className="h-tile"><Icon size={17} strokeWidth={1.8} /></span>
                  <p className="mt-4 text-[15px] font-medium">{item.title}</p>
                  <p className="h-sub mt-1 text-sm">{item.detail}</p>
                  <p className="mt-4 text-sm font-medium text-[var(--h-accent)]">{item.minutes} минут</p>
                </button>;
              })}
            </div>
          </section>
        </>
      )}

      <Modal open={practice != null} onClose={() => setPractice(null)} title={practice ? practice.title : ''}>
        {practice && <MindfulnessPracticeForm onCancel={() => setPractice(null)} onSaved={() => setPractice(null)} existingMinutes={minutesToday} existingStress={stressToday} suggestedKind={practice.title} />}
      </Modal>
    </div>
  );
}
