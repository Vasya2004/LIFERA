'use client';

import { useState } from 'react';
import { Plus, Target } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import SegmentedTabs from '@/components/ui/SegmentedTabs';
import { BUTTON, BUTTON_SIZE } from '@/components/ui/styles';
import { GlassPanel } from '@/components/home/HomeWidgets';
import { GoalForm } from '@/components/goals/GoalForms';
import { GoalCard, Ring, formatDay } from '@/components/goals/GoalCard';
import { clearGoalsCache, useGoalSteps, useGoals } from '@/hooks/useGoals';
import { useSkills } from '@/hooks/useSkills';
import { goalApi } from '@/lib/goals';
import { goalsSummary } from '@/lib/goals-progress';
import { todayISO } from '@/lib/doit-dates';

const FILTERS = [
  ['active', 'Идут'],
  ['achieved', 'Достигнутые'],
  ['other', 'Пауза и отказ'],
];

function daysWord(n) {
  const last = n % 10;
  if (n % 100 >= 11 && n % 100 <= 14) return 'дней';
  if (last === 1) return 'день';
  if (last >= 2 && last <= 4) return 'дня';
  return 'дней';
}

export default function GoalsPage() {
  const goalsQuery = useGoals();
  const stepsQuery = useGoalSteps();
  const skillsQuery = useSkills();
  const [filter, setFilter] = useState('active');
  const [modal, setModal] = useState(null); // 'goal' | { goal }
  const [error, setError] = useState(null);

  const today = todayISO();
  const goals = goalsQuery.data ?? [];
  const steps = stepsQuery.data ?? [];
  const isLoading = goalsQuery.isLoading || stepsQuery.isLoading;
  const hasError = goalsQuery.isError || stepsQuery.isError;

  function reload() {
    clearGoalsCache();
    goalsQuery.refetch();
    stepsQuery.refetch();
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
  const summary = goalsSummary(goals, steps, today);
  const subtitle = isLoading
    ? ''
    : summary.active === 0
      ? 'Пока нет идущих целей'
      : `${summary.active} идут${summary.nearest ? ` · ближайший срок через ${summary.nearest.daysLeft} ${daysWord(summary.nearest.daysLeft)}` : ''}`;

  const editingGoal = modal && typeof modal === 'object' ? modal.goal : null;
  const modalTitle = editingGoal ? 'Изменить цель' : 'Новая цель';

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">Цели</h1>
          {subtitle && <p className="h-sub mt-1 text-sm">{subtitle}</p>}
        </div>
        <button type="button" onClick={() => setModal('goal')} className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}>
          <Plus size={16} /> Добавить цель
        </button>
      </header>

      {(hasError || error) && (
        <p className="mb-4 rounded-2xl border border-red-300/60 bg-red-500/15 px-4 py-2 text-sm">
          {error ?? 'Не удалось загрузить данные. Обновите страницу.'}
        </p>
      )}

      {isLoading ? (
        <p className="h-sub text-sm">Загрузка…</p>
      ) : (
        <>
          <SegmentedTabs
            className="mb-5"
            items={FILTERS.map(([key, label]) => ({ key, label: `${label} ${counts[key]}` }))}
            activeKey={filter}
            onChange={setFilter}
          />

          <div className="grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start">
            <GlassPanel icon={Target} title="Общий прогресс" className="flex flex-col items-center text-center">
              {summary.averagePercent === null ? (
                <p className="h-sub py-6 text-sm">Появится, когда у цели будет число или этапы.</p>
              ) : (
                <>
                  <Ring percent={summary.averagePercent} />
                  <p className="h-sub mt-2 text-xs">средний по идущим целям</p>
                </>
              )}
              {summary.nearest && (
                <div className="mt-4 w-full border-t border-[var(--h-border)] pt-3 text-left">
                  <p className="h-sub text-[11px]">Ближайший срок</p>
                  <p className="mt-0.5 text-sm">{summary.nearest.title}</p>
                  <p className="h-sub text-xs">{formatDay(summary.nearest.date)}</p>
                </div>
              )}
            </GlassPanel>

            {visibleGoals.length === 0 ? (
              <div className="h-glass p-6">
                <p className="h-sub text-sm">{goals.length === 0 ? 'Пока нет целей.' : 'В этом списке пока пусто.'}</p>
                {goals.length === 0 && (
                  <button type="button" onClick={() => setModal('goal')} className={`${BUTTON.primary} ${BUTTON_SIZE.sm} mt-3`}>
                    <Plus size={15} /> Добавить первую цель
                  </button>
                )}
              </div>
            ) : (
              <ul className="grid items-start gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,21rem),1fr))]">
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
          </div>
        </>
      )}

      <Modal open={modal != null} onClose={() => setModal(null)} title={modal ? modalTitle : ''}>
        {modal ? (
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
