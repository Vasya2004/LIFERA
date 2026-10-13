'use client';

import { useState } from 'react';
import { Check, Pencil, Trash2 } from 'lucide-react';
import { BUTTON, BUTTON_SIZE } from '@/components/ui/styles';
import { stepApi } from '@/lib/goals';
import { areaLabel } from '@/lib/goals-catalog';
import { formatNumber, goalProgress, isOverdue } from '@/lib/goals-progress';

export function formatDay(day) {
  return new Date(`${day}T00:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

function AreaChip({ area }) {
  return (
    <span className="h-chip whitespace-nowrap px-2.5 py-1 text-[11px] text-[var(--h-sub)]">{areaLabel(area)}</span>
  );
}

/** Кольцо с процентом: общий прогресс идущих целей. */
export function Ring({ percent }) {
  const r = 50;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 120 120" className="h-[120px] w-[120px]" role="img" aria-label={`Средний прогресс ${percent}%`}>
      <circle cx="60" cy="60" r={r} fill="none" stroke="var(--h-dim)" strokeWidth="10" />
      <circle
        cx="60"
        cy="60"
        r={r}
        fill="none"
        stroke="var(--h-accent)"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={`${(percent / 100) * c} ${c}`}
        transform="rotate(-90 60 60)"
      />
      <text x="60" y="67" textAnchor="middle" fontSize="24" fontWeight="300" fill="currentColor">
        {percent}%
      </text>
    </svg>
  );
}

export function GoalCard({ goal, steps, today, onEdit, onAchieve, onChangeSteps }) {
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
    <li className="h-glass h-rise p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[15px] font-medium">{goal.title}</p>
          {goal.description && <p className="h-sub mt-0.5 text-sm">{goal.description}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <AreaChip area={goal.area} />
          <button
            type="button"
            onClick={() => onEdit(goal)}
            className="h-sub rounded-lg p-1.5 transition-colors hover:bg-[var(--h-chip)] hover:text-[var(--h-text)]"
            aria-label="Изменить цель"
          >
            <Pencil size={15} />
          </button>
        </div>
      </div>

      {(progress.basis !== 'none' || goal.target_date) && (
        <div className="mt-3">
          <div className="h-sub mb-1.5 flex justify-between gap-3 text-xs">
            <span>
              {numberLine ?? (steps.length > 0 ? `Этапы: ${doneSteps} из ${steps.length}` : '')}
              {numberLine && steps.length > 0 ? ` · этапы ${doneSteps}/${steps.length}` : ''}
            </span>
            {progress.basis !== 'none' && <span className="text-[var(--h-text)]">{progress.percent}%</span>}
          </div>
          {progress.basis !== 'none' && (
            <div className="h-1.5 overflow-hidden rounded-full bg-[var(--h-dim)]">
              <div
                className="h-full rounded-full transition-[width] duration-500"
                style={{ width: `${progress.percent}%`, background: 'linear-gradient(90deg, var(--h-accent-2), var(--h-accent))' }}
              />
            </div>
          )}
          <p className={`mt-1.5 text-xs ${overdue ? 'text-[var(--h-danger)]' : 'h-sub'}`}>
            {goal.status === 'achieved' && goal.achieved_on
              ? `Достигнута ${formatDay(goal.achieved_on)}`
              : goal.target_date
                ? `${overdue ? 'Срок прошёл, ' : 'До '}${formatDay(goal.target_date)}`
                : ''}
          </p>
        </div>
      )}

      {goal.status !== 'achieved' && (
        <div className="mt-3 space-y-1.5">
          {steps.map((step) => (
            <label key={step.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[var(--h-accent)]"
                checked={step.done_on !== null}
                onChange={async (e) => {
                  await stepApi.setDone(step.id, e.target.checked);
                  onChangeSteps();
                }}
              />
              <span className={step.done_on ? 'h-sub line-through' : ''}>{step.title}</span>
              <button
                type="button"
                onClick={async (e) => {
                  e.preventDefault();
                  if (!window.confirm('Удалить этап?')) return;
                  await stepApi.remove(step.id);
                  onChangeSteps();
                }}
                className="h-sub ml-auto hover:text-[var(--h-danger)]"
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
            className="w-full rounded-xl border border-dashed px-3 py-1.5 text-sm"
          />
        </div>
      )}

      {goal.status === 'active' && (
        <div className="mt-3 flex justify-end">
          <button type="button" onClick={() => onAchieve(goal)} className={`${BUTTON.secondary} ${BUTTON_SIZE.sm}`}>
            <Check size={15} /> Достигнута
          </button>
        </div>
      )}
    </li>
  );
}

