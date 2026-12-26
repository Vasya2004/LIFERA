'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Brain, Dumbbell, Flame, Footprints, HeartPulse, Moon, MoonStar, Trash2, Utensils, Zap, CalendarClock, FlaskConical } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import { MealForm, MetricForm, SleepForm, WorkoutForm } from '@/components/health/HealthForms';
import HealthPageSkeleton from '@/components/health/HealthPageSkeleton';
import HealthDiaryCard from '@/components/health/HealthDiaryCard';
import { AreaChart, Bars, Empty, GlassCard, GlassPanel, TickGauge } from '@/components/home/HomeWidgets';
import { useHealthMetrics, useHealthProfile, useLabReports, useMeals, useWorkouts } from '@/hooks/useHealth';
import { mealApi, workoutApi } from '@/lib/health';
import { MEAL_TYPES, WORKOUT_KINDS, labelOf } from '@/lib/health-catalog';
import {
  average,
  dailySeries,
  formatHours,
  mealTotals,
  sleepScore,
} from '@/lib/health-scores';
import { healthAgeResult, latestRecoveryResult, loadForDay, recoveryForDay } from '@/lib/health-score-engine';
import { formatCount } from '@/lib/character-format';
import { ageLabel, latestMetric, recentSeries, weekdayLetter } from '@/lib/home';
import { WEEKDAY_LABELS, daysAgoISO, todayISO } from '@/lib/doit-dates';

const MODALS = {
  sleep: { title: 'Записать сон', Form: SleepForm },
  meal: { title: 'Добавить еду', Form: MealForm },
  workout: { title: 'Добавить тренировку', Form: WorkoutForm },
  metric: { title: 'Добавить показатель', Form: MetricForm },
};

const ACTIONS = [
  ['Сон', Moon, '/health/sleep'],
  ['Еда', Utensils, '/health/nutrition'],
  ['Тренировки', Dumbbell, '/health/workouts'],
  ['Стресс', Brain, '/health/mind'],
  ['Анализы', FlaskConical, '/health/labs'],
  ['WHOOP', Zap, '/health/whoop'],
];

function weekdayLabel(day) {
  return WEEKDAY_LABELS[new Date(`${day}T00:00:00`).getDay()];
}

function relativeDay(day, today) {
  if (day === today) return 'сегодня';
  if (day === daysAgoISO(1)) return 'вчера';
  const [, month, date] = day.split('-');
  return `${date}.${month}`;
}

function Big({ children, unit }) {
  return (
    <p className="text-[26px] font-light leading-none">
      {children} {unit && <span className="h-sub text-xs">{unit}</span>}
    </p>
  );
}

function AddHint({ onClick, children }) {
  return (
    <button type="button" onClick={onClick} className="h-sub text-left text-sm underline-offset-4 hover:text-[var(--h-text)] hover:underline">
      {children}
    </button>
  );
}

export default function HealthPage() {
  const metricsQuery = useHealthMetrics();
  const mealsQuery = useMeals();
  const workoutsQuery = useWorkouts();
  const reportsQuery = useLabReports();
  const profileQuery = useHealthProfile();
  const [modal, setModal] = useState(null);

  const today = todayISO();
  const metrics = metricsQuery.data ?? [];
  const meals = mealsQuery.data ?? [];
  const workouts = workoutsQuery.data ?? [];
  const reports = reportsQuery.data ?? [];
  const isLoading = metricsQuery.isLoading || mealsQuery.isLoading || workoutsQuery.isLoading;
  const hasError = metricsQuery.isError || mealsQuery.isError || workoutsQuery.isError;

  function removeEntry(api, id) {
    if (!window.confirm('Удалить запись?')) return;
    api
      .remove(id)
      .catch((err) => console.error('Delete failed:', err));
  }

  const sleepByDay = dailySeries(metrics, 'sleep_hours');
  const deepByDay = dailySeries(metrics, 'sleep_deep_hours');
  const remByDay = dailySeries(metrics, 'sleep_rem_hours');

  const lastDay = (series) => [...series.keys()].sort().pop() ?? null;

  const sleepDay = lastDay(sleepByDay);
  const sleepHours = sleepDay ? sleepByDay.get(sleepDay) : null;
  const restorative =
    sleepDay && (deepByDay.has(sleepDay) || remByDay.has(sleepDay))
      ? (deepByDay.get(sleepDay) ?? 0) + (remByDay.get(sleepDay) ?? 0)
      : null;
  const sleepPoints = sleepHours != null ? sleepScore(sleepHours, restorative) : null;

  const recovery = latestRecoveryResult(metrics);
  const load = loadForDay(metrics, workouts, today, today);
  const recoveryHistory = Array.from({ length: 35 }, (_, index) => {
    const day = daysAgoISO(34 - index);
    return recoveryForDay(metrics, day);
  });
  const profile = profileQuery.data?.[0] ?? null;
  const healthAge = healthAgeResult(profile, metrics, recoveryHistory, today);
  const mindfulnessByDay = dailySeries(metrics, 'mindful_min');
  const stressByDay = dailySeries(metrics, 'stress_level');
  const mindfulnessToday = mindfulnessByDay.get(today) ?? 0;
  const stressToday = stressByDay.get(today) ?? null;

  const stepsWeek = recentSeries(metrics, 'steps', today, 7);
  const sleepWeekSeries = recentSeries(metrics, 'sleep_hours', today, 7);
  const heartWeek = recentSeries(metrics, 'resting_hr', today, 7);
  const lastSteps = latestMetric(metrics, 'steps', today);
  const lastHeart = latestMetric(metrics, 'resting_hr', today);
  const dayLabels = stepsWeek.map((point) => weekdayLetter(point.day));

  const week = Array.from({ length: 7 }, (_, i) => {
    const day = daysAgoISO(6 - i);
    return { day, hours: sleepByDay.get(day) ?? null };
  });
  const weekAverage = average(week.filter((d) => d.hours != null).map((d) => d.hours));
  const lastSleepIndex = week.reduce((last, d, i) => (d.hours != null ? i : last), -1);

  const todayMeals = meals.filter((m) => m.eaten_on === today);
  const totals = mealTotals(todayMeals);
  const weekWorkouts = workouts.filter((w) => w.performed_on >= daysAgoISO(6));

  const ActiveForm = modal ? MODALS[modal].Form : null;
  return (
    <div>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">Здоровье</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/health/metrics" className="h-chip px-4 py-2 text-sm font-medium transition-transform active:scale-95">
            Все показатели
          </Link>
          {ACTIONS.map(([label, Icon, href]) => (
            <Link key={label} href={href} className="h-chip px-4 py-2 text-sm font-medium transition-transform active:scale-95">
              <Icon size={15} />
              {label}
            </Link>
          ))}
        </div>
      </header>

      <HealthDiaryCard />

      {hasError && (
        <p className="mb-4 rounded-2xl border border-red-300/60 bg-red-500/15 px-4 py-2 text-sm">Не удалось загрузить данные. Обновите страницу.</p>
      )}

      {isLoading ? (
        <HealthPageSkeleton />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 2xl:grid-cols-6">
            <Link href="/health/metrics/steps" className="block h-full transition-transform active:scale-[0.99]">
            <GlassPanel className="h-[184px] sm:h-[192px]" icon={Footprints} title="Шаги" period="7 дней" delay={0}>
              {lastSteps ? (
                <>
                  <Big unit={ageLabel(lastSteps.ageDays)}>{formatCount(lastSteps.value)}</Big>
                  <Bars values={stepsWeek.map((p) => p.value)} labels={dayLabels} />
                </>
              ) : (
                <Empty>нет данных</Empty>
              )}
            </GlassPanel>
            </Link>

            <Link href="/health/metrics/sleep_hours" className="block h-full transition-transform active:scale-[0.99]">
            <GlassPanel className="h-[184px] overflow-hidden sm:h-[192px]" icon={MoonStar} title="Сон" period="7 дней" delay={50}>
              {sleepHours != null ? (
                <div className="flex h-[102px] min-h-0 flex-col overflow-hidden">
                  <div className="flex min-w-0 items-end gap-1.5 whitespace-nowrap">
                    <span className="shrink-0 text-[26px] font-light leading-none">{formatHours(sleepHours)}</span>
                    <span className="h-sub min-w-0 truncate pb-px text-[10px]">{relativeDay(sleepDay, today)}</span>
                  </div>
                  <AreaChart values={sleepWeekSeries.map((p) => p.value)} className="mt-2 h-[38px] w-full shrink-0 overflow-visible" />
                  <p className="h-sub mt-auto text-[10px] leading-none">оценка {sleepPoints}</p>
                </div>
              ) : (
                <AddHint onClick={() => setModal('sleep')}>Записать первый сон</AddHint>
              )}
            </GlassPanel>
            </Link>

            <Link href="/health/metrics/resting_hr" className="block h-full transition-transform active:scale-[0.99]">
            <GlassPanel className="h-[184px] sm:h-[192px]" icon={HeartPulse} title="Пульс покоя" period="7 дней" delay={100}>
              {lastHeart ? (
                <>
                  <Big unit={`уд/мин · ${ageLabel(lastHeart.ageDays)}`}>{formatCount(Math.round(lastHeart.value))}</Big>
                  <Bars values={heartWeek.map((p) => p.value)} labels={dayLabels} highlightLast={false} gold />
                </>
              ) : (
                <Empty>нет данных</Empty>
              )}
            </GlassPanel>
            </Link>

            <Link href="/health/recovery" className="block h-full transition-transform active:scale-[0.99]">
            <GlassPanel className="h-[184px] overflow-hidden sm:h-[192px]" icon={Zap} title="Восстановление" delay={150}>
              {recovery.value != null ? (
                <div className="flex h-[102px] justify-center">
                  <TickGauge fraction={recovery.value / 100} value={`${recovery.value}%`} caption={`уверенность: ${recovery.confidence === 'high' ? 'высокая' : recovery.confidence === 'medium' ? 'средняя' : 'предварительная'}`} compact tone="ok" />
                </div>
              ) : (
                <Empty>{recovery.missing.slice(0, 2).join(' · ') || 'Нужны ВСР и пульс покоя'}</Empty>
              )}
            </GlassPanel>
            </Link>

            <Link href="/health/load" className="block h-full transition-transform active:scale-[0.99]">
            <GlassPanel className="h-[184px] sm:h-[192px]" icon={Flame} title="Нагрузка" delay={200}>
              {load.value != null ? (
                <>
                  <Big>{load.value}%</Big>
                  <span className="mt-5 block h-1.5 overflow-hidden rounded-full bg-[var(--h-dim)]">
                    <span className="block h-full rounded-full" style={{ width: `${Math.min(load.value, 100)}%`, background: 'linear-gradient(90deg, var(--h-accent-2), var(--h-accent))' }} />
                  </span>
                  <p className="h-sub mt-2 text-[11px]">движение и тренировки · день продолжается</p>
                </>
              ) : <Empty>{load.missing.slice(0, 2).join(' · ') || 'Нет данных об активности'}</Empty>}
            </GlassPanel>
            </Link>

            <Link href="/health/health-age" className="block h-full transition-transform active:scale-[0.99]">
            <GlassPanel className="h-[184px] sm:h-[192px]" icon={CalendarClock} title="Возраст здоровья" delay={250}>
              {healthAge.value != null ? (
                <>
                  <Big unit="лет">≈ {healthAge.value}</Big>
                  <p className="h-sub mt-3 text-[11px]">диапазон {healthAge.range?.min}–{healthAge.range?.max} · {healthAge.confidence === 'high' ? 'высокая' : healthAge.confidence === 'medium' ? 'средняя' : 'предварительная'} уверенность</p>
                </>
              ) : (
                <Empty>{profileQuery.isError ? 'Профиль станет доступен после миграции' : healthAge.missing.slice(0, 2).join(' · ') || 'Подготовить оценку'}</Empty>
              )}
            </GlassPanel>
            </Link>
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <GlassPanel icon={MoonStar} title="Сон за неделю" period={weekAverage != null ? `в среднем ${formatHours(weekAverage)}` : undefined} delay={300}>
              <div className="flex h-36 items-end gap-2.5" role="img" aria-label="Сон за 7 дней">
                {week.map(({ day, hours }, i) => (
                  <div key={day} className="flex h-full flex-1 items-end" title={hours != null ? formatHours(hours) : 'нет записи'}>
                    <span
                      className="w-full rounded-lg"
                      style={{
                        height: `${hours != null ? Math.max(Math.min(100, (hours / 10) * 100), 6) : 5}%`,
                        background: hours != null && i === lastSleepIndex ? 'linear-gradient(180deg, var(--h-accent-2), var(--h-accent))' : 'var(--h-dim)',
                        opacity: hours == null ? 0.6 : 1,
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="h-sub mt-1.5 flex gap-2.5 text-[10px]">
                {week.map(({ day, hours }) => (
                  <span key={day} className="flex-1 text-center">
                    {weekdayLabel(day)}
                    {hours != null && <span className="block text-[var(--h-text)]">{formatHours(hours)}</span>}
                  </span>
                ))}
              </div>
              {weekAverage == null && <p className="h-sub mt-3 text-sm">Пока нет записей за неделю.</p>}
            </GlassPanel>

            <GlassPanel icon={Utensils} title="Питание сегодня" period={todayMeals.length > 0 ? `${totals.kcal} ккал` : undefined} delay={350}>
              {todayMeals.length === 0 ? (
                <AddHint onClick={() => setModal('meal')}>Сегодня ещё ничего не записано. Добавить еду</AddHint>
              ) : (
                <>
                  <div className="mb-2 grid grid-cols-3 gap-3">
                    {[
                      ['Белки', totals.protein],
                      ['Жиры', totals.fat],
                      ['Углеводы', totals.carbs],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <p className="h-sub text-[10px]">{label}</p>
                        <p className="text-[15px]">{value} г</p>
                      </div>
                    ))}
                  </div>
                  <ul>
                    {todayMeals.map((meal) => (
                      <li key={meal.id} className="flex items-center justify-between gap-2 border-t border-[var(--h-border)] py-2 text-sm">
                        <span className="min-w-0 truncate">
                          {meal.meal_type && <span className="h-sub mr-1.5 text-xs">{labelOf(MEAL_TYPES, meal.meal_type)}</span>}
                          {meal.description}
                        </span>
                        <span className="h-sub flex shrink-0 items-center gap-2 text-xs">
                          {meal.kcal != null && `${meal.kcal} ккал`}
                          <button type="button" onClick={() => removeEntry(mealApi, meal.id)} className="hover:text-[var(--h-danger)]" aria-label="Удалить">
                            <Trash2 size={14} />
                          </button>
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </GlassPanel>
          </div>

          <GlassPanel icon={Dumbbell} title="Тренировки недели" period={weekWorkouts.length > 0 ? `${weekWorkouts.length} за 7 дней` : undefined} delay={400}>
            {weekWorkouts.length === 0 ? (
              <AddHint onClick={() => setModal('workout')}>За последние 7 дней тренировок нет. Добавить тренировку</AddHint>
            ) : (
              <ul className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(15rem,1fr))]">
                {weekWorkouts.map((w) => (
                  <li key={w.id} className="group rounded-2xl border border-[var(--h-border)] bg-[var(--h-chip)] px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 truncate text-[15px] font-medium">{w.title || labelOf(WORKOUT_KINDS, w.kind)}</p>
                      <button type="button" onClick={() => removeEntry(workoutApi, w.id)} className="h-sub opacity-0 transition-opacity hover:text-[var(--h-danger)] focus:opacity-100 group-hover:opacity-100" aria-label="Удалить">
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <p className="h-sub mt-1 text-xs">
                      {[
                        w.duration_min != null && `${w.duration_min} мин`,
                        w.distance_km != null && `${w.distance_km} км`,
                        w.rpe != null && `тяжесть ${w.rpe}`,
                      ]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </p>
                    <p className="h-sub mt-2 text-[11px]">{weekdayLabel(w.performed_on)}, {relativeDay(w.performed_on, today)}</p>
                  </li>
                ))}
              </ul>
            )}
          </GlassPanel>

          <GlassCard icon={Brain} title="Стресс" period="7 дней" href="/health/stress" delay={300}>
            {mindfulnessToday > 0 || stressToday != null ? (
              <>
                <Big unit={mindfulnessToday > 0 ? 'мин практики' : ''}>{mindfulnessToday > 0 ? mindfulnessToday : `уровень ${stressToday}`}</Big>
                <p className="h-sub mt-3 text-[11px]">{stressToday != null ? `напряжение ${stressToday} из 5` : 'Добавьте короткую практику'}</p>
              </>
            ) : (
              <Empty>Медитации, дыхание и ежедневное самочувствие</Empty>
            )}
          </GlassCard>

          <GlassCard icon={FlaskConical} title="Анализы" period={reports.length ? `${reports.length} в истории` : undefined} href="/health/labs" delay={350}>
            {reportsQuery.isLoading ? (
              <span className="home-skeleton-shimmer mt-3 block h-8 w-3/5 rounded-lg" />
            ) : reports.length ? (
              <>
                <Big>{reports[0].title}</Big>
                <p className="h-sub mt-3 text-[11px]">{reports[0].collected_on ? new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' }).format(new Date(reports[0].collected_on + 'T00:00:00')) : 'Последний чекап'}</p>
              </>
            ) : (
              <Empty>Файлы и результаты чекапов</Empty>
            )}
          </GlassCard>
        </div>
      )}

      <Modal open={modal != null} onClose={() => setModal(null)} title={modal ? MODALS[modal].title : ''}>
        {ActiveForm && (
          <ActiveForm
            onCancel={() => setModal(null)}
            existingMinutes={mindfulnessToday}
            existingStress={stressToday}
            onSaved={() => {
              setModal(null);
            }}
          />
        )}
      </Modal>
    </div>
  );
}
