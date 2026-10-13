'use client';

import { useState } from 'react';
import { Plus, Trash2, Trophy } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import { BUTTON, BUTTON_SIZE } from '@/components/ui/styles';
import { AchievementForm } from '@/components/goals/GoalForms';
import { clearGoalsCache, useAchievements } from '@/hooks/useGoals';
import { achievementApi } from '@/lib/goals';
import { areaLabel } from '@/lib/goals-catalog';
import { todayISO } from '@/lib/doit-dates';

function formatDay(day) {
  return new Date(`${day}T00:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

function Stat({ label, value }) {
  return (
    <div className="h-glass h-rise p-4">
      <p className="h-sub text-xs">{label}</p>
      <p className="mt-1 text-[28px] font-light leading-none">{value}</p>
    </div>
  );
}

export default function AchievementsPage() {
  const query = useAchievements();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(null);

  const achievements = query.data ?? [];
  const years = [...new Set(achievements.map((a) => a.achieved_on.slice(0, 4)))];
  const thisYear = todayISO().slice(0, 4);
  const byArea = Object.entries(
    achievements.reduce((acc, a) => ({ ...acc, [a.area]: (acc[a.area] ?? 0) + 1 }), {}),
  ).sort((a, b) => b[1] - a[1]);

  function reload() {
    clearGoalsCache();
    query.refetch();
  }

  function remove(id) {
    if (!window.confirm('Удалить достижение?')) return;
    setError(null);
    achievementApi
      .remove(id)
      .then(reload)
      .catch((err) => {
        console.error('Achievement delete failed:', err);
        setError('Не удалось удалить. Обновите страницу и попробуйте ещё раз.');
      });
  }

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">Достижения</h1>
          <p className="h-sub mt-1 text-sm">Всё, чего ты добился</p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}>
          <Plus size={16} /> Своё достижение
        </button>
      </header>

      {(query.isError || error) && (
        <p className="mb-4 rounded-2xl border border-red-300/60 bg-red-500/15 px-4 py-2 text-sm">
          {error ?? 'Не удалось загрузить данные. Обновите страницу.'}
        </p>
      )}

      {query.isLoading ? (
        <p className="h-sub text-sm">Загрузка…</p>
      ) : achievements.length === 0 ? (
        <div className="h-glass p-6">
          <p className="h-sub text-sm">Достижений пока нет. Отметьте цель достигнутой или добавьте своё.</p>
          <button type="button" onClick={() => setOpen(true)} className={`${BUTTON.primary} ${BUTTON_SIZE.sm} mt-3`}>
            <Plus size={15} /> Добавить достижение
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(9rem,1fr))]">
            <Stat label="Всего" value={achievements.length} />
            <Stat label="В этом году" value={achievements.filter((a) => a.achieved_on.startsWith(thisYear)).length} />
            <div className="h-glass h-rise p-4 sm:col-span-2">
              <p className="h-sub mb-2 text-xs">По областям</p>
              <div className="flex flex-wrap gap-1.5">
                {byArea.map(([area, count]) => (
                  <span key={area} className="h-chip px-3 py-1 text-xs">
                    {areaLabel(area)} <span className="h-sub">{count}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="grid items-start gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,26rem),1fr))]">
            {years.map((year) => {
              const items = achievements.filter((a) => a.achieved_on.startsWith(year));
              return (
                <section key={year} className="h-glass h-rise p-4">
                  <div className="mb-1 flex items-center justify-between">
                    <h2 className="font-medium">{year}</h2>
                    <span className="h-sub text-xs">{items.length}</span>
                  </div>
                  <ul>
                    {items.map((a) => (
                      <li key={a.id} className="group flex items-center gap-3 border-t border-[var(--h-border)] py-2.5 first:border-t-0 text-sm">
                        <span className="h-tile shrink-0">
                          <Trophy size={16} strokeWidth={1.8} />
                        </span>
                        <span className="min-w-0 flex-1">
                          {a.title}
                          {a.goal_id && <span className="h-sub ml-1.5 text-xs">(из цели)</span>}
                          <span className="h-sub block text-xs">{formatDay(a.achieved_on)}</span>
                        </span>
                        <span className="h-chip whitespace-nowrap px-2.5 py-1 text-[11px] text-[var(--h-sub)]">{areaLabel(a.area)}</span>
                        <button
                          type="button"
                          onClick={() => remove(a.id)}
                          className="h-sub opacity-0 transition-opacity hover:text-[var(--h-danger)] focus:opacity-100 group-hover:opacity-100"
                          aria-label="Удалить достижение"
                        >
                          <Trash2 size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Своё достижение">
        <AchievementForm
          onCancel={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            reload();
          }}
        />
      </Modal>
    </div>
  );
}
