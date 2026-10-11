'use client';

import { useState } from 'react';
import { Dumbbell, Moon, Plus, Trash2, Utensils } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import { MealForm, MetricForm, SleepForm, WorkoutForm } from '@/components/health/HealthForms';
import { clearHealthCache, useHealthMetrics, useMeals, useWorkouts } from '@/hooks/useHealth';
import { mealApi, workoutApi } from '@/lib/health';
import { MEAL_TYPES, WORKOUT_KINDS, labelOf } from '@/lib/health-catalog';
import {
  average,
  baselineOf,
  dailySeries,
  formatHours,
  mealTotals,
  recoveryScore,
  sleepScore,
  strainScore,
} from '@/lib/health-scores';
import { WEEKDAY_LABELS, daysAgoISO, todayISO } from '@/lib/doit-dates';

const MODALS = {
  sleep: { title: 'Записать сон', Form: SleepForm },
  meal: { title: 'Добавить еду', Form: MealForm },
  workout: { title: 'Добавить тренировку', Form: WorkoutForm },
  metric: { title: 'Добавить показатель', Form: MetricForm },
};

function weekdayLabel(day) {
  return WEEKDAY_LABELS[new Date(`${day}T00:00:00`).getDay()];
}

function relativeDay(day, today) {
  if (day === today) return 'сегодня';
  if (day === daysAgoISO(1)) return 'вчера';
  const [, month, date] = day.split('-');
  return `${date}.${month}`;
}

function Stat({ label, value, hint }) {
  return (
    <div className="rounded-3xl border border-neutral-200 bg-white px-5 py-4 shadow-[0_8px_30px_rgba(24,24,27,0.04)]">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="mt-0.5 text-xl font-semibold">{value}</p>
      <p className="mt-0.5 text-xs text-neutral-400">{hint}</p>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_8px_30px_rgba(24,24,27,0.04)]">
      <h2 className="mb-4 text-sm font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default function HealthPage() {
  const metricsQuery = useHealthMetrics();
  const mealsQuery = useMeals();
  const workoutsQuery = useWorkouts();
  const [modal, setModal] = useState(null);

  const today = todayISO();
  const metrics = metricsQuery.data ?? [];
  const meals = mealsQuery.data ?? [];
  const workouts = workoutsQuery.data ?? [];
  const isLoading = metricsQuery.isLoading || mealsQuery.isLoading || workoutsQuery.isLoading;
  const hasError = metricsQuery.isError || mealsQuery.isError || workoutsQuery.isError;

  function reload() {
    clearHealthCache();
    metricsQuery.refetch();
    mealsQuery.refetch();
    workoutsQuery.refetch();
  }

  function removeEntry(api, id) {
    if (!window.confirm('Удалить запись?')) return;
    api
      .remove(id)
      .then(reload)
      .catch((err) => console.error('Delete failed:', err));
  }

  const sleepByDay = dailySeries(metrics, 'sleep_hours');
  const deepByDay = dailySeries(metrics, 'sleep_deep_hours');
  const remByDay = dailySeries(metrics, 'sleep_rem_hours');
  const hrvByDay = dailySeries(metrics, 'hrv');
  const restingByDay = dailySeries(metrics, 'resting_hr');
  const bioAgeByDay = dailySeries(metrics, 'bio_age');

  const lastDay = (series) => [...series.keys()].sort().pop() ?? null;

  const sleepDay = lastDay(sleepByDay);
  const sleepHours = sleepDay ? sleepByDay.get(sleepDay) : null;
  const restorative =
    sleepDay && (deepByDay.has(sleepDay) || remByDay.has(sleepDay))
      ? (deepByDay.get(sleepDay) ?? 0) + (remByDay.get(sleepDay) ?? 0)
      : null;
  const sleepPoints = sleepHours != null ? sleepScore(sleepHours, restorative) : null;

  const recoveryDay = lastDay(new Map([...hrvByDay].filter(([day]) => restingByDay.has(day))));
  const priorValues = (series) =>
    [...series].filter(([day]) => day !== recoveryDay).map(([, value]) => value);
  const recovery = recoveryDay
    ? recoveryScore({
        hrv: hrvByDay.get(recoveryDay),
        restingHr: restingByDay.get(recoveryDay),
        baselineHrv: baselineOf(priorValues(hrvByDay)),
        baselineRestingHr: baselineOf(priorValues(restingByDay)),
        sleep: sleepPoints,
      })
    : null;

  const todayWorkouts = workouts.filter((w) => w.performed_on === today);
  const strain = strainScore(todayWorkouts);

  const bioDay = lastDay(bioAgeByDay);
  const bioAge = bioDay ? bioAgeByDay.get(bioDay) : null;

  const week = Array.from({ length: 7 }, (_, i) => {
    const day = daysAgoISO(6 - i);
    return { day, hours: sleepByDay.get(day) ?? null };
  });
  const weekAverage = average(week.filter((d) => d.hours != null).map((d) => d.hours));

  const todayMeals = meals.filter((m) => m.eaten_on === today);
  const totals = mealTotals(todayMeals);
  const weekWorkouts = workouts.filter((w) => w.performed_on >= daysAgoISO(6));

  const ActiveForm = modal ? MODALS[modal].Form : null;

  return (
    <div>
      <div className="mb-8 flex items-end justify-between gap-4">
        <div><p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-400">Самочувствие и восстановление</p><h1 className="text-3xl font-semibold tracking-[-0.035em]">Здоровье</h1></div>
        <span className="text-sm text-neutral-500">
          {weekdayLabel(today)}, {new Date(`${today}T00:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}
        </span>
      </div>

      {hasError && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          Не удалось загрузить данные. Обновите страницу.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat
          label="Сон"
          value={sleepHours != null ? formatHours(sleepHours) : '—'}
          hint={sleepPoints != null ? `оценка ${sleepPoints}, ${relativeDay(sleepDay, today)}` : 'нет записей'}
        />
        <Stat
          label="Восстановление"
          value={recovery != null ? `${recovery}%` : '—'}
          hint={recovery != null ? 'примерно' : 'нужны пульс покоя и ВСР за 5+ дней'}
        />
        <Stat
          label="Нагрузка"
          value={`${strain}%`}
          hint={todayWorkouts.length > 0 ? 'за сегодня, примерно' : 'сегодня тренировок нет'}
        />
        <Stat
          label="Биовозраст"
          value={bioAge != null ? String(bioAge).replace('.', ',') : '—'}
          hint={bioAge != null ? `лет, ${relativeDay(bioDay, today)}` : 'вносится вручную'}
        />
      </div>

      <div className="my-4 flex flex-wrap gap-2">
        {[
          ['sleep', 'Записать сон', Moon],
          ['meal', 'Добавить еду', Utensils],
          ['workout', 'Добавить тренировку', Dumbbell],
          ['metric', 'Показатель', Plus],
        ].map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setModal(key)}
            className="flex items-center gap-2 rounded-2xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm font-medium shadow-sm transition hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-md"
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-sm text-neutral-500">Загрузка…</p>
      ) : (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Section title="Сон за неделю">
              <div className="flex h-24 gap-2">
                {week.map(({ day, hours }) => (
                  <div key={day} className="flex flex-1 flex-col">
                    {/* высота области столбца задана (flex-1 внутри колонки), поэтому процент считается от неё */}
                    <div className="flex flex-1 items-end">
                      <div
                        className={`w-full rounded-t ${hours != null ? 'bg-neutral-900' : 'bg-neutral-200'}`}
                        style={{ height: `${hours != null ? Math.min(100, (hours / 10) * 100) : 4}%` }}
                        title={hours != null ? formatHours(hours) : 'нет записи'}
                      />
                    </div>
                    <span className="mt-1 text-center text-xs text-neutral-500">{weekdayLabel(day)}</span>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs text-neutral-500">
                {weekAverage != null ? `В среднем ${formatHours(weekAverage)}` : 'Пока нет записей за неделю'}
              </p>
            </Section>

            <Section title="Питание сегодня">
              {todayMeals.length === 0 ? (
                <p className="text-sm text-neutral-500">Сегодня ещё ничего не записано.</p>
              ) : (
                <>
                  <p className="text-sm">
                    <span className="text-lg font-semibold">{totals.kcal}</span> ккал
                  </p>
                  <p className="mt-1 text-xs text-neutral-500">
                    Белки {totals.protein} г · Жиры {totals.fat} г · Углеводы {totals.carbs} г
                  </p>
                  <ul className="mt-3 divide-y">
                    {todayMeals.map((meal) => (
                      <li key={meal.id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
                        <span className="min-w-0 truncate">
                          {meal.meal_type && (
                            <span className="mr-1.5 text-xs text-neutral-400">
                              {labelOf(MEAL_TYPES, meal.meal_type)}
                            </span>
                          )}
                          {meal.description}
                        </span>
                        <span className="flex shrink-0 items-center gap-2 text-xs text-neutral-500">
                          {meal.kcal != null && `${meal.kcal} ккал`}
                          <button
                            type="button"
                            onClick={() => removeEntry(mealApi, meal.id)}
                            className="text-neutral-400 hover:text-red-600"
                            aria-label="Удалить"
                          >
                            <Trash2 size={14} />
                          </button>
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Section>
          </div>

          <Section title="Тренировки недели">
            {weekWorkouts.length === 0 ? (
              <p className="text-sm text-neutral-500">За последние 7 дней тренировок нет.</p>
            ) : (
              <ul className="divide-y">
                {weekWorkouts.map((w) => (
                  <li key={w.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="min-w-0 truncate font-medium">
                      {w.title || labelOf(WORKOUT_KINDS, w.kind)}
                    </span>
                    <span className="shrink-0 text-xs text-neutral-500">
                      {[
                        w.duration_min != null && `${w.duration_min} мин`,
                        w.distance_km != null && `${w.distance_km} км`,
                        w.rpe != null && `тяжесть ${w.rpe}`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                    <span className="flex shrink-0 items-center gap-2 text-xs text-neutral-500">
                      {weekdayLabel(w.performed_on)}
                      <button
                        type="button"
                        onClick={() => removeEntry(workoutApi, w.id)}
                        className="text-neutral-400 hover:text-red-600"
                        aria-label="Удалить"
                      >
                        <Trash2 size={14} />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>
      )}

      <Modal open={modal != null} onClose={() => setModal(null)} title={modal ? MODALS[modal].title : ''}>
        {ActiveForm && (
          <ActiveForm
            onCancel={() => setModal(null)}
            onSaved={() => {
              setModal(null);
              reload();
            }}
          />
        )}
      </Modal>
    </div>
  );
}
