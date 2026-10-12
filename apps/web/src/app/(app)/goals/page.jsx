'use client';

import { useState } from 'react';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import { AchievementForm, GoalForm } from '@/components/goals/GoalForms';
import { clearGoalsCache, useAchievements, useGoalSteps, useGoals } from '@/hooks/useGoals';
import { useSkills } from '@/hooks/useSkills';
import { achievementApi, goalApi, stepApi } from '@/lib/goals';
import { areaLabel } from '@/lib/goals-catalog';
import { formatNumber, goalProgress, isOverdue } from '@/lib/goals-progress';
import { todayISO } from '@/lib/doit-dates';

const FILTERS = [
  ['active', 'Идут'],
  ['achieved', 'Достигнутые'],
  ['other', 'Пауза и отказ'],
];

function formatDay(day) {
  return new Date(`${day}T00:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

function AreaChip({ area }) {
  return (
    <span className="whitespace-nowrap rounded-full bg-neutral-100 px-2.5 py-1 text-xs text-neutral-600">
      {areaLabel(area)}
    </span>
  );
}

function GoalCard({ goal, steps, today, onEdit, onAchieve, onChangeSteps }) {
  const [newStep, setNewStep] = useState('');
  const progress = goalProgress(goal, steps);
  const overdue = isOverdue(goal, today);
  const doneSteps = steps.filter((s) => s.done_on !== null).length;
  const unit = goal.unit ? ` ${goal.unit}` : '';

  const numberLine =
    goal.target_value !== null && goal.start_value !== null
      ? `${formatNumber(goal.start_value)} → ${formatNumber(goal.target_value)}${unit} · сейчас ${formatNumber(
          goal.current_value ?? goal.start_value,
        )}`
      : null;

  async function addStep() {
    const title = newStep.trim();
    if (!title) return;
    setNewStep('');
    await stepApi.add(goal.id, title, steps.length);
    onChangeSteps();
  }

  return (
    <li className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_8px_30px_rgba(24,24,27,0.04)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">{goal.title}</p>
          {goal.description && <p className="mt-0.5 text-sm text-neutral-500">{goal.description}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <AreaChip area={goal.area} />
          <button
            type="button"
            onClick={() => onEdit(goal)}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900"
            aria-label="Изменить цель"
          >
            <Pencil size={15} />
          </button>
        </div>
      </div>

      {(progress.basis !== 'none' || goal.target_date) && (
        <div className="mt-3">
          <div className="mb-1.5 flex justify-between gap-3 text-xs text-neutral-500">
            <span>
              {numberLine ?? (steps.length > 0 ? `Этапы: ${doneSteps} из ${steps.length}` : '')}
              {numberLine && steps.length > 0 ? ` · этапы ${doneSteps}/${steps.length}` : ''}
            </span>
            <span className={overdue ? 'text-red-600' : ''}>
              {progress.basis !== 'none' && `${progress.percent}%`}
              {goal.status === 'achieved' && goal.achieved_on
                ? ` · достигнута ${formatDay(goal.achieved_on)}`
                : goal.target_date
                  ? `${progress.basis !== 'none' ? ' · ' : ''}${overdue ? 'срок прошёл, ' : 'до '}${formatDay(goal.target_date)}`
                  : ''}
            </span>
          </div>
          {progress.basis !== 'none' && (
            <div className="h-1.5 overflow-hidden rounded-full bg-neutral-100">
              <div className="h-full rounded-full bg-neutral-900" style={{ width: `${progress.percent}%` }} />
            </div>
          )}
        </div>
      )}

      {goal.status !== 'achieved' && (
        <div className="mt-3 space-y-1.5">
          {steps.map((step) => (
            <label key={step.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={step.done_on !== null}
                onChange={async (e) => {
                  await stepApi.setDone(step.id, e.target.checked);
                  onChangeSteps();
                }}
              />
              <span className={step.done_on ? 'text-neutral-400 line-through' : ''}>{step.title}</span>
              <button
                type="button"
                onClick={async (e) => {
                  e.preventDefault();
                  if (!window.confirm('Удалить этап?')) return;
                  await stepApi.remove(step.id);
                  onChangeSteps();
                }}
                className="ml-auto text-neutral-300 hover:text-red-600"
                aria-label="Удалить этап"
              >
                <Trash2 size={13} />
              </button>
            </label>
          ))}
          <input
            value={newStep}
            onChange={(e) => setNewStep(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addStep();
              }
            }}
            placeholder="Добавить этап и нажать Enter"
            className="w-full rounded-lg border border-dashed px-2.5 py-1.5 text-sm"
          />
        </div>
      )}

      {goal.status === 'active' && (
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={() => onAchieve(goal)}
            className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm transition-colors hover:bg-neutral-50"
          >
            <Check size={15} /> Достигнута
          </button>
        </div>
      )}
    </li>
  );
}

export default function GoalsPage() {
  const goalsQuery = useGoals();
  const stepsQuery = useGoalSteps();
  const achievementsQuery = useAchievements();
  const skillsQuery = useSkills();
  const [tab, setTab] = useState('goals');
  const [filter, setFilter] = useState('active');
  const [modal, setModal] = useState(null); // 'goal' | 'achievement' | { goal }
  const [error, setError] = useState(null);

  const today = todayISO();
  const goals = goalsQuery.data ?? [];
  const steps = stepsQuery.data ?? [];
  const achievements = achievementsQuery.data ?? [];
  const isLoading = goalsQuery.isLoading || stepsQuery.isLoading || achievementsQuery.isLoading;
  const hasError = goalsQuery.isError || stepsQuery.isError || achievementsQuery.isError;

  function reload() {
    clearGoalsCache();
    goalsQuery.refetch();
    stepsQuery.refetch();
    achievementsQuery.refetch();
  }

  function guard(work) {
    setError(null);
    work().then(reload).catch((err) => {
      console.error('Goals action failed:', err);
      setError('Не удалось выполнить действие. Обновите страницу и попробуйте ещё раз.');
    });
  }

  function achieve(goal) {
    if (!window.confirm(`Отметить цель «${goal.title}» достигнутой?`)) return;
    guard(() => goalApi.achieve(goal.id));
  }

  const inFilter = (goal) =>
    filter === 'other' ? goal.status === 'paused' || goal.status === 'dropped' : goal.status === filter;
  const counts = Object.fromEntries(
    FILTERS.map(([key]) => [
      key,
      goals.filter((g) => (key === 'other' ? g.status === 'paused' || g.status === 'dropped' : g.status === key)).length,
    ]),
  );
  const visibleGoals = goals.filter(inFilter);

  const years = [...new Set(achievements.map((a) => a.achieved_on.slice(0, 4)))];

  const editingGoal = modal && typeof modal === 'object' ? modal.goal : null;
  const modalTitle = editingGoal ? 'Изменить цель' : modal === 'achievement' ? 'Своё достижение' : 'Новая цель';

  return (
    <div>
      <div className="mb-8 flex items-end justify-between gap-4">
        <div><p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-400">Направление и прогресс</p><h1 className="text-3xl font-semibold tracking-[-0.035em]">Цели</h1></div>
        <button
          type="button"
          onClick={() => setModal(tab === 'goals' ? 'goal' : 'achievement')}
          className="flex items-center gap-2 rounded-2xl bg-neutral-950 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-neutral-800"
        >
          <Plus size={16} /> {tab === 'goals' ? 'Добавить цель' : 'Своё достижение'}
        </button>
      </div>

      <div className="mb-5 flex w-fit gap-1 rounded-2xl border border-neutral-200 bg-neutral-50 p-1.5">
        {[
          ['goals', 'Цели'],
          ['achievements', 'Достижения'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-xl px-3.5 py-2 text-sm font-medium transition ${
              tab === key ? 'bg-neutral-950 text-white shadow-sm' : 'text-neutral-500 hover:bg-white hover:text-neutral-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {(hasError || error) && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error ?? 'Не удалось загрузить данные. Обновите страницу.'}
        </p>
      )}

      {isLoading ? (
        <p className="text-sm text-neutral-500">Загрузка…</p>
      ) : tab === 'goals' ? (
        <>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {FILTERS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-md px-2.5 py-1 text-xs ${
                  filter === key ? 'bg-neutral-900 text-white' : 'text-neutral-500 hover:bg-neutral-100'
                }`}
              >
                {label} {counts[key]}
              </button>
            ))}
          </div>
          {visibleGoals.length === 0 ? (
            <p className="text-sm text-neutral-500">
              {goals.length === 0 ? 'Пока нет целей. Добавьте первую.' : 'В этом списке пока пусто.'}
            </p>
          ) : (
            <ul className="space-y-3">
              {visibleGoals.map((goal) => (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  steps={steps.filter((s) => s.goal_id === goal.id)}
                  today={today}
                  onEdit={(g) => setModal({ goal: g })}
                  onAchieve={achieve}
                  onChangeSteps={reload}
                />
              ))}
            </ul>
          )}
        </>
      ) : achievements.length === 0 ? (
        <p className="text-sm text-neutral-500">Достижений пока нет. Отметьте цель достигнутой или добавьте своё.</p>
      ) : (
        <div className="space-y-5">
          {years.map((year) => (
            <section key={year}>
              <h2 className="mb-2 text-sm font-semibold">{year}</h2>
              <ul className="divide-y rounded-xl border">
                {achievements
                  .filter((a) => a.achieved_on.startsWith(year))
                  .map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                      <span className="min-w-0">
                        {a.title}
                        {a.goal_id && <span className="ml-1.5 text-xs text-neutral-400">(из цели)</span>}
                      </span>
                      <span className="flex shrink-0 items-center gap-3">
                        <AreaChip area={a.area} />
                        <span className="text-xs text-neutral-500">{formatDay(a.achieved_on)}</span>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm('Удалить достижение?')) guard(() => achievementApi.remove(a.id));
                          }}
                          className="text-neutral-300 hover:text-red-600"
                          aria-label="Удалить достижение"
                        >
                          <Trash2 size={14} />
                        </button>
                      </span>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <Modal open={modal != null} onClose={() => setModal(null)} title={modal ? modalTitle : ''}>
        {modal === 'achievement' ? (
          <AchievementForm
            onCancel={() => setModal(null)}
            onSaved={() => {
              setModal(null);
              reload();
            }}
          />
        ) : modal ? (
          <GoalForm
            key={editingGoal?.id ?? 'new'}
            goal={editingGoal ?? undefined}
            skills={skillsQuery.data ?? []}
            onCancel={() => setModal(null)}
            onSaved={() => {
              setModal(null);
              reload();
            }}
          />
        ) : null}
      </Modal>
    </div>
  );
}
