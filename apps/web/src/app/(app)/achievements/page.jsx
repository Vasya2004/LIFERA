'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import { BUTTON, BUTTON_SIZE } from '@/components/ui/styles';
import { AchievementForm } from '@/components/goals/GoalForms';
import { clearGoalsCache, useAchievements } from '@/hooks/useGoals';
import { achievementApi } from '@/lib/goals';
import { areaLabel } from '@/lib/goals-catalog';

function formatDay(day) {
  return new Date(`${day}T00:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

export default function AchievementsPage() {
  const query = useAchievements();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(null);

  const achievements = query.data ?? [];
  const years = [...new Set(achievements.map((a) => a.achieved_on.slice(0, 4)))];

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
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">Достижения</h1>
        <button type="button" onClick={() => setOpen(true)} className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}>
          <Plus size={16} /> Своё достижение
        </button>
      </div>

      {(query.isError || error) && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error ?? 'Не удалось загрузить данные. Обновите страницу.'}
        </p>
      )}

      {query.isLoading ? (
        <p className="text-sm text-neutral-500">Загрузка…</p>
      ) : achievements.length === 0 ? (
        <p className="text-sm text-neutral-500">Достижений пока нет. Отметьте цель достигнутой или добавьте своё.</p>
      ) : (
        <div className="space-y-6">
          {years.map((year) => (
            <section key={year}>
              <h2 className="mb-2 text-sm font-medium text-neutral-500">{year}</h2>
              <ul className="divide-y divide-neutral-100 rounded-3xl border border-neutral-200 bg-white">
                {achievements
                  .filter((a) => a.achieved_on.startsWith(year))
                  .map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm">
                      <span className="min-w-0">
                        {a.title}
                        {a.goal_id && <span className="ml-1.5 text-xs text-neutral-400">(из цели)</span>}
                      </span>
                      <span className="flex shrink-0 items-center gap-3">
                        <span className="whitespace-nowrap rounded-full bg-neutral-100 px-2.5 py-1 text-xs text-neutral-600">
                          {areaLabel(a.area)}
                        </span>
                        <span className="text-xs text-neutral-500">{formatDay(a.achieved_on)}</span>
                        <button
                          type="button"
                          onClick={() => remove(a.id)}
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
