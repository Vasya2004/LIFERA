'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Bot, Brain, ChevronLeft, ChevronRight, Coffee, Droplets, Dumbbell, MoonStar, Plus, Salad, Settings2, Sparkles, Target, Wind } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import { MealForm, MindfulnessPracticeForm, NutritionExtrasForm, NutritionTargetsForm, SleepForm, WorkoutForm } from '@/components/health/HealthForms';
import { AreaChart, Bars, Empty, GlassPanel } from '@/components/home/HomeWidgets';
import { useHealthMetrics, useHealthMetricsLong, useHealthProfile, useMeals, useWorkouts } from '@/hooks/useHealth';
import { mealApi, workoutApi } from '@/lib/health';
import { MEAL_TYPES, WORKOUT_KINDS, labelOf } from '@/lib/health-catalog';
import { average, dailySeries, formatHours, mealTotals, sleepScore } from '@/lib/health-scores';
import { averageWorkoutRpe, completedSleepNights, countMealsByType, sumWorkoutMinutes } from '@/lib/health-section-stats';
import { daysAgoISO, todayISO } from '@/lib/doit-dates';
import { weekdayLetter } from '@/lib/home';
import { addDaysISO } from '@/lib/habitly';

const PRACTICES = [
  { title: 'Медитация', detail: 'Несколько минут внимания к дыханию', minutes: 10, icon: Sparkles },
  { title: 'Дыхание', detail: 'Мягкая пауза, чтобы снизить напряжение', minutes: 3, icon: Wind },
  { title: 'Прогулка без телефона', detail: 'Вернуть внимание в настоящий момент', minutes: 15, icon: Brain },
];

function Back({ title, description, action }) {
  const displayTitle = title === 'Стресс' ? 'Ментальное здоровье' : title;
  const displayDescription = title === 'Стресс'
    ? 'Замечайте настроение, энергию и напряжение. Раздел поддерживает самонаблюдение и не ставит диагнозов.'
    : description;
  return <header className="flex flex-wrap items-start justify-between gap-3"><div><Link href="/health" className="h-sub inline-flex items-center gap-1 text-sm transition-colors hover:text-[var(--h-text)]"><ArrowLeft size={15} /> Здоровье</Link><h1 className="mt-2 text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">{displayTitle}</h1><p className="h-sub mt-1 max-w-xl text-sm">{displayDescription}</p></div>{action}</header>;
}

function State({ loading, error, children }) {
  if (loading) return <div className="grid gap-4 md:grid-cols-2" aria-busy="true"><div className="home-skeleton-shimmer h-56 rounded-[1.35rem]" /><div className="home-skeleton-shimmer h-56 rounded-[1.35rem]" /></div>;
  return <>{error && <p className="rounded-2xl border border-red-300/60 bg-red-500/15 px-4 py-2 text-sm">Не удалось загрузить данные. Обновите страницу.</p>}{children}</>;
}

function Stat({ label, value, detail }) {
  return <div className="rounded-2xl bg-[var(--h-chip)] px-3 py-3"><p className="h-sub text-[11px]">{label}</p><p className="mt-1 text-xl font-light tabular-nums">{value}</p>{detail && <p className="h-sub mt-1 text-[11px]">{detail}</p>}</div>;
}

function remove(api, id) {
  if (window.confirm('Удалить запись?')) api.remove(id).catch((error) => console.error('Health delete failed:', error));
}

export function SleepSection() {
  const query = useHealthMetricsLong();
  const [open, setOpen] = useState(false);
  const [period, setPeriod] = useState(30);
  const metrics = query.data ?? [];
  const sleep = dailySeries(metrics, 'sleep_hours');
  const deep = dailySeries(metrics, 'sleep_deep_hours');
  const rem = dailySeries(metrics, 'sleep_rem_hours');
  const days = Array.from({ length: period }, (_, index) => daysAgoISO(period - 1 - index));
  const hours = days.map((day) => sleep.get(day) ?? null);
  const recentDays = [...sleep.keys()].sort().reverse().slice(0, 10);
  const latestDay = [...sleep.keys()].sort().at(-1);
  const latest = latestDay ? sleep.get(latestDay) : null;
  const restorative = latestDay && (deep.get(latestDay) ?? 0) + (rem.get(latestDay) ?? 0);
  const score = latest == null ? null : sleepScore(latest, restorative || null);
  const periodAverage = average(hours.filter((value) => value != null));
  const sleepTarget = 8;
  const deficit = hours.reduce((total, value) => total + (value == null ? 0 : Math.max(0, sleepTarget - value)), 0);

  return <div className="space-y-4">
    <Back title="Сон" description="Продолжительность, восстановительные стадии, регулярность и накопленный дефицит сна." action={<button type="button" onClick={() => setOpen(true)} className="h-chip px-4 py-2 text-sm font-medium"><Plus size={15} /> Записать сон</button>} />
    <div className="flex justify-end"><div className="flex rounded-full border border-[var(--h-border)] bg-[var(--h-chip)] p-1">{[7, 30, 90].map((value) => <button key={value} type="button" onClick={() => setPeriod(value)} className={`rounded-full px-3 py-1.5 text-sm ${period === value ? 'bg-[var(--h-pill-bg)] text-[var(--h-pill-text)]' : 'h-sub'}`}>{value} дн.</button>)}</div></div>
    <State loading={query.isLoading} error={query.isError}>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <GlassPanel icon={MoonStar} title={`Сон за ${period} дней`} period={periodAverage != null ? `в среднем ${formatHours(periodAverage)}` : undefined}><p className="text-[34px] font-light leading-none">{latest == null ? '—' : formatHours(latest)}</p><AreaChart values={hours} className="mt-5 h-[88px] w-full overflow-visible" /><p className="h-sub mt-2 text-xs">Пустые дни не считаются нулевым сном.</p></GlassPanel>
        <GlassPanel icon={MoonStar} title="Последняя ночь">{score == null ? <Empty>Добавьте первую запись сна, чтобы увидеть оценку.</Empty> : <><p className="text-[42px] font-light leading-none">{score}<span className="h-sub ml-1 text-sm">/ 100</span></p><div className="mt-5 flex h-3 overflow-hidden rounded-full bg-[var(--h-dim)]">{latest > 0 && <><span className="bg-indigo-400" style={{ width: `${Math.min(100, ((deep.get(latestDay) ?? 0) / latest) * 100)}%` }} /><span className="bg-violet-400" style={{ width: `${Math.min(100, ((rem.get(latestDay) ?? 0) / latest) * 100)}%` }} /><span className="bg-sky-300" style={{ flex: 1 }} /></>}</div><p className="h-sub mt-2 text-xs">Глубокий · REM · основной сон</p></>}</GlassPanel>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><Stat label="Среднее" value={periodAverage == null ? '—' : formatHours(periodAverage)} detail={`${period} дней`} /><Stat label="Ночи ≥ 7 ч" value={completedSleepNights(hours)} detail="в выбранном периоде" /><Stat label="Дефицит" value={formatHours(deficit)} detail="до ориентира 8 ч" /><Stat label="Глубокий + REM" value={restorative ? formatHours(restorative) : '—'} detail="последняя ночь" /></div>
      <GlassPanel icon={MoonStar} title="История сна" period={`${recentDays.length} последних записей`}>{recentDays.length === 0 ? <Empty>История появится после первой записи.</Empty> : <ul>{recentDays.map((day) => <li key={day} className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--h-border)] py-3 text-sm"><span>{new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' }).format(new Date(`${day}T00:00:00`))}</span><span className="tabular-nums">{formatHours(sleep.get(day))}<span className="h-sub ml-2 text-xs">{deep.has(day) || rem.has(day) ? `фазы ${formatHours((deep.get(day) ?? 0) + (rem.get(day) ?? 0))}` : 'дневной итог'}</span></span></li>)}</ul>}</GlassPanel>
    </State>
    <Modal open={open} onClose={() => setOpen(false)} title="Записать сон"><SleepForm onCancel={() => setOpen(false)} onSaved={() => setOpen(false)} /></Modal>
  </div>;
}

export function NutritionSection() {
  const query = useMeals();
  const metricsQuery = useHealthMetrics();
  const profileQuery = useHealthProfile();
  const [editing, setEditing] = useState(null);
  const [showTargets, setShowTargets] = useState(false);
  const [showExtras, setShowExtras] = useState(false);
  const [selectedDay, setSelectedDay] = useState(todayISO());
  const meals = query.data ?? [];
  const metrics = metricsQuery.data ?? [];
  const profile = profileQuery.data?.[0] ?? null;
  const today = todayISO();
  const dayMeals = meals.filter((meal) => meal.eaten_on === selectedDay);
  const totals = mealTotals(dayMeals);
  const types = countMealsByType(dayMeals);
  const days = Array.from({ length: 7 }, (_, index) => daysAgoISO(6 - index));
  const kcal = days.map((day) => mealTotals(meals.filter((meal) => meal.eaten_on === day)).kcal);
  const water = dailySeries(metrics, 'water_ml');
  const caffeine = dailySeries(metrics, 'caffeine_mg');
  const waterForDay = water.get(selectedDay) ?? null;
  const caffeineForDay = caffeine.get(selectedDay) ?? null;
  const earliestDay = days[0];
  const dayLabel = selectedDay === today
    ? 'Сегодня'
    : new Intl.DateTimeFormat('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' }).format(new Date(`${selectedDay}T00:00:00`));
  const targets = [
    { label: 'Калории', value: totals.kcal, target: profile?.calorie_target, unit: 'ккал' },
    { label: 'Белки', value: totals.protein, target: profile?.protein_target_g, unit: 'г' },
    { label: 'Жиры', value: totals.fat, target: profile?.fat_target_g, unit: 'г' },
    { label: 'Углеводы', value: totals.carbs, target: profile?.carbs_target_g, unit: 'г' },
  ];
  const hasTargets = targets.some((item) => item.target != null);

  function sourceLabel(source) {
    if (source === 'ai') return 'добавлено ИИ';
    if (source === 'apple_health') return 'Apple Health';
    if (source === 'import') return 'импорт';
    return 'вручную';
  }

  return <div className="space-y-4">
    <Back title="Еда" description="Дневник питания без оценок «хорошо» и «плохо» — ручные записи и добавление через ИИ работают вместе." action={<button type="button" onClick={() => setEditing({ eaten_on: selectedDay })} className="h-chip px-4 py-2 text-sm font-medium"><Plus size={15} /> Добавить еду</button>} />
    <div className="flex items-center justify-between gap-3 rounded-full border border-[var(--h-border)] bg-[var(--h-chip)] p-1.5">
      <button type="button" onClick={() => setSelectedDay((day) => addDaysISO(day, -1))} disabled={selectedDay <= earliestDay} className="flex h-9 w-9 items-center justify-center rounded-full disabled:opacity-25" aria-label="Предыдущий день"><ChevronLeft size={17} /></button>
      <div className="min-w-0 text-center"><p className="text-sm font-medium first-letter:uppercase">{dayLabel}</p><p className="h-sub text-[10px]">{selectedDay}</p></div>
      <button type="button" onClick={() => setSelectedDay((day) => addDaysISO(day, 1))} disabled={selectedDay >= today} className="flex h-9 w-9 items-center justify-center rounded-full disabled:opacity-25" aria-label="Следующий день"><ChevronRight size={17} /></button>
    </div>
    <State loading={query.isLoading || metricsQuery.isLoading || profileQuery.isLoading} error={query.isError || metricsQuery.isError || profileQuery.isError}>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <GlassPanel icon={Salad} title={dayLabel} period={dayMeals.length ? `${dayMeals.length} приёма` : undefined}><p className="text-[34px] font-light leading-none">{totals.kcal}<span className="h-sub ml-1 text-sm">ккал</span></p><div className="mt-5 grid grid-cols-3 gap-2"><Stat label="Белки" value={`${totals.protein} г`} /><Stat label="Жиры" value={`${totals.fat} г`} /><Stat label="Углеводы" value={`${totals.carbs} г`} /></div></GlassPanel>
        <GlassPanel icon={Salad} title="Ритм недели"><Bars values={kcal} labels={days.map(weekdayLetter)} /><p className="h-sub mt-3 text-sm">В среднем {Math.round(kcal.reduce((sum, value) => sum + value, 0) / 7)} ккал в день.</p></GlassPanel>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <GlassPanel icon={Target} title="Ориентиры" period={hasTargets ? 'на день' : 'не заданы'}>
          <div className="space-y-3">{targets.map((item) => { const share = item.target ? Math.min(100, Math.round((item.value / Number(item.target)) * 100)) : 0; return <div key={item.label}><div className="mb-1.5 flex items-center justify-between gap-2 text-xs"><span>{item.label}</span><span className="h-sub tabular-nums">{item.value} {item.unit}{item.target != null ? ` из ${Math.round(Number(item.target))}` : ''}</span></div><span className="block h-1.5 overflow-hidden rounded-full bg-[var(--h-dim)]"><span className="block h-full rounded-full bg-[var(--h-accent)] transition-[width]" style={{ width: `${share}%` }} /></span></div>; })}</div>
          <button type="button" onClick={() => setShowTargets(true)} className="h-sub mt-4 inline-flex items-center gap-1.5 text-sm hover:text-[var(--h-text)]"><Settings2 size={14} /> {hasTargets ? 'Изменить ориентиры' : 'Задать ориентиры'}</button>
        </GlassPanel>
        <GlassPanel icon={Droplets} title="Вода и кофеин" period={selectedDay === today ? 'сегодня' : selectedDay}>
          <div className="grid grid-cols-2 gap-3"><Stat label="Вода" value={waterForDay == null ? '—' : `${Math.round(waterForDay)} мл`} /><Stat label="Кофеин" value={caffeineForDay == null ? '—' : `${Math.round(caffeineForDay)} мг`} /></div>
          <button type="button" onClick={() => setShowExtras(true)} className="h-sub mt-4 inline-flex items-center gap-1.5 text-sm hover:text-[var(--h-text)]"><Coffee size={14} /> Записать итог дня</button>
        </GlassPanel>
      </div>
      <section className="h-glass flex items-start gap-3 p-4">
        <span className="h-tile shrink-0"><Bot size={17} strokeWidth={1.8} /></span>
        <div className="min-w-0"><h2 className="text-[15px] font-medium">Можно добавить через ИИ</h2><p className="h-sub mt-1 text-sm">Напишите в чате, например: «Добавь мой обед: гречка 200 г, куриная грудка 180 г и салат». Ассистент занесёт описание, тип приёма пищи, калории и БЖУ. Если точных данных нет, значения будут отмечены только там, где их можно уверенно оценить.</p></div>
      </section>
      <GlassPanel icon={Salad} title={`Приёмы пищи · ${dayLabel.toLowerCase()}`} period={dayMeals.length ? undefined : 'пока пусто'}>{dayMeals.length === 0 ? <Empty>Добавьте первый приём пищи вручную или попросите ИИ записать его из чата.</Empty> : <ul>{dayMeals.map((meal) => <li key={meal.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--h-border)] py-3 text-sm"><span className="min-w-0"><span className="h-sub mr-2 text-xs">{labelOf(MEAL_TYPES, meal.meal_type || '')}</span>{meal.description}<span className="h-sub mt-0.5 block text-[10px]">{sourceLabel(meal.source)}</span></span><span className="flex shrink-0 items-center gap-3"><span className="h-sub text-xs">{meal.kcal ?? '—'} ккал</span><button type="button" onClick={() => setEditing(meal)} className="h-sub text-xs hover:text-[var(--h-text)]">Изменить</button><button type="button" onClick={() => remove(mealApi, meal.id)} className="h-sub text-xs hover:text-[var(--h-danger)]">Удалить</button></span></li>)}</ul>}</GlassPanel>
      <GlassPanel icon={Salad} title="Структура дня"><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{MEAL_TYPES.map((type) => <Stat key={type.key} label={type.label} value={types[type.key] ?? 0} detail="записей" />)}</div></GlassPanel>
    </State>
    <Modal open={editing != null} onClose={() => setEditing(null)} title={editing?.id ? 'Изменить приём пищи' : 'Добавить еду'}>{editing && <MealForm initial={editing} onCancel={() => setEditing(null)} onSaved={() => setEditing(null)} />}</Modal>
    <Modal open={showTargets} onClose={() => setShowTargets(false)} title="Ориентиры питания"><NutritionTargetsForm initial={profile} onCancel={() => setShowTargets(false)} onSaved={() => { setShowTargets(false); profileQuery.refetch(); }} /></Modal>
    <Modal open={showExtras} onClose={() => setShowExtras(false)} title="Вода и кофеин"><NutritionExtrasForm day={selectedDay} initialWater={waterForDay} initialCaffeine={caffeineForDay} onCancel={() => setShowExtras(false)} onSaved={() => { setShowExtras(false); metricsQuery.refetch(); }} /></Modal>
  </div>;
}

export function WorkoutsSection() {
  const query = useWorkouts();
  const [open, setOpen] = useState(false);
  const workouts = query.data ?? [];
  const today = todayISO();
  const week = workouts.filter((workout) => workout.performed_on >= daysAgoISO(6));
  const minutes = sumWorkoutMinutes(week);
  const rpe = averageWorkoutRpe(week);
  const days = Array.from({ length: 7 }, (_, index) => daysAgoISO(6 - index));
  const loads = days.map((day) => sumWorkoutMinutes(week.filter((workout) => workout.performed_on === day)));
  const todayWorkouts = workouts.filter((workout) => workout.performed_on === today);

  return <div className="space-y-4">
    <Back title="Тренировки" description="Нагрузка, пульс, длительность и ваше ощущение от каждой тренировки." action={<button type="button" onClick={() => setOpen(true)} className="h-chip px-4 py-2 text-sm font-medium"><Plus size={15} /> Добавить тренировку</button>} />
    <State loading={query.isLoading} error={query.isError}>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <GlassPanel icon={Dumbbell} title="Нагрузка недели" period={`${week.length} тренировок`}><p className="text-[34px] font-light leading-none">{minutes}<span className="h-sub ml-1 text-sm">мин</span></p><Bars values={loads} labels={days.map(weekdayLetter)} /><p className="h-sub mt-2 text-sm">{rpe == null ? 'Добавляйте тяжесть, чтобы видеть интенсивность.' : `Средняя тяжесть: ${rpe.toFixed(1).replace('.', ',')} из 10.`}</p></GlassPanel>
        <GlassPanel icon={Dumbbell} title="Сегодня">{todayWorkouts.length ? <><p className="text-[34px] font-light leading-none">{sumWorkoutMinutes(todayWorkouts)}<span className="h-sub ml-1 text-sm">мин</span></p><p className="h-sub mt-2 text-sm">Вы уже нашли время для движения.</p></> : <Empty>Сегодня тренировок пока нет. Можно начать с короткой прогулки.</Empty>}</GlassPanel>
      </div>
      <GlassPanel icon={Dumbbell} title="Последние тренировки" period={workouts.length ? `${workouts.length} всего` : undefined}>
        {workouts.length === 0 ? <Empty>Первая тренировка появится здесь.</Empty> : <ul>{workouts.slice(0, 12).map((workout) => <li key={workout.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--h-border)] py-3 text-sm"><Link href={`/health/workouts/${workout.id}`} className="min-w-0 hover:text-[var(--h-accent)]"><strong className="font-medium">{workout.title || labelOf(WORKOUT_KINDS, workout.kind)}</strong><span className="h-sub ml-2 text-xs">{workout.performed_on}</span></Link><span className="flex shrink-0 items-center gap-3"><span className="h-sub text-xs">{[workout.duration_min && `${workout.duration_min} мин`, workout.distance_km && `${workout.distance_km} км`, workout.rpe && `RPE ${workout.rpe}`].filter(Boolean).join(' · ')}</span><button type="button" onClick={() => remove(workoutApi, workout.id)} className="h-sub text-xs hover:text-[var(--h-danger)]">Удалить</button></span></li>)}</ul>}
      </GlassPanel>
    </State>
    <Modal open={open} onClose={() => setOpen(false)} title="Добавить тренировку"><WorkoutForm onCancel={() => setOpen(false)} onSaved={() => setOpen(false)} /></Modal>
  </div>;
}

function practiceStreak(minutesByDay, today) {
  let total = 0;
  for (let offset = 0; offset < 365; offset += 1) {
    const value = minutesByDay.get(daysAgoISO(offset)) ?? 0;
    if (value <= 0) {
      if (offset === 0 && today === todayISO()) continue;
      break;
    }
    total += 1;
  }
  return total;
}

export function MentalHealthSection() {
  const query = useHealthMetrics();
  const [practice, setPractice] = useState(null);
  const metrics = query.data ?? [];
  const today = todayISO();
  const minutes = dailySeries(metrics, 'mindful_min');
  const stress = dailySeries(metrics, 'stress_level');
  const days = Array.from({ length: 7 }, (_, index) => daysAgoISO(6 - index));
  const minutesWeek = days.map((day) => minutes.get(day) ?? 0);
  const stressWeek = days.map((day) => stress.get(day) ?? null);
  const stressValues = stressWeek.filter((value) => value != null);
  const minutesToday = minutes.get(today) ?? 0;
  const currentStress = stress.get(today) ?? null;
  const streak = practiceStreak(minutes, today);

  return <div className="space-y-4"><Back title="Стресс" description="Замечайте уровень напряжения и создавайте короткие паузы, которые помогают восстановить фокус." action={<button type="button" onClick={() => setPractice(PRACTICES[0])} className="h-chip px-4 py-2 text-sm font-medium"><Plus size={15} /> Добавить практику</button>} /><State loading={query.isLoading} error={query.isError}><div className="grid gap-4 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]"><GlassPanel icon={Brain} title="Состояние сегодня" period={minutesToday ? `${minutesToday} мин практики` : undefined}><p className="text-[34px] font-light leading-none">{currentStress == null ? 'Как вы?' : `${currentStress} / 5`}</p><p className="h-sub mt-2 text-sm">{currentStress == null ? 'Отметьте самочувствие — это займёт несколько секунд.' : currentStress <= 2 ? 'Сейчас можно сохранить этот спокойный темп.' : currentStress === 3 ? 'Небольшая пауза может вернуть фокус.' : 'Дайте себе короткую передышку.'}</p><button type="button" onClick={() => setPractice(PRACTICES[1])} className="mt-4 text-sm font-medium underline-offset-4 hover:underline">Отметить состояние</button></GlassPanel><GlassPanel icon={Brain} title="Ритм недели" period={streak ? `${streak} дн. подряд` : undefined}>{minutesWeek.some(Boolean) ? <Bars values={minutesWeek} labels={days.map(weekdayLetter)} /> : <Empty>Первая короткая практика уже создаст ваш ритм.</Empty>}<p className="h-sub mt-3 text-sm">Среднее напряжение: {stressValues.length ? `${average(stressValues).toFixed(1).replace('.', ',')} из 5` : 'пока нет отметок'}.</p></GlassPanel></div><section><div className="mb-3"><h2 className="text-lg font-medium">Что попробовать сейчас</h2><p className="h-sub mt-1 text-sm">Выберите то, на что есть силы именно сегодня.</p></div><div className="grid gap-3 md:grid-cols-3">{PRACTICES.map((item) => { const Icon = item.icon; return <button key={item.title} type="button" onClick={() => setPractice(item)} className="h-glass group p-4 text-left transition-transform hover:-translate-y-0.5 active:scale-[0.99]"><span className="h-tile"><Icon size={17} strokeWidth={1.8} /></span><p className="mt-4 text-[15px] font-medium">{item.title}</p><p className="h-sub mt-1 text-sm">{item.detail}</p><p className="mt-4 text-sm font-medium text-[var(--h-accent)]">{item.minutes} минут</p></button>; })}</div></section></State><Modal open={practice != null} onClose={() => setPractice(null)} title={practice?.title ?? ''}>{practice && <MindfulnessPracticeForm onCancel={() => setPractice(null)} onSaved={() => setPractice(null)} existingMinutes={minutesToday} existingStress={currentStress} suggestedKind={practice.title} />}</Modal></div>;
}
