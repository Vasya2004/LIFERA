'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Medal3D from '@/components/medal/Medal3D';
import { tierCounts, tierStyle } from '@/lib/medals';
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
        <div className="h-glass flex flex-col items-center p-8 text-center">
          <Medal3D emblem="trophy" size={110} />
          <p className="h-sub mt-3 text-sm">Достижений пока нет. Отметьте цель достигнутой или добавьте своё.</p>
          <button type="button" onClick={() => setOpen(true)} className={`${BUTTON.primary} ${BUTTON_SIZE.sm} mt-3`}>
            <Plus size={15} /> Добавить достижение
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(9rem,1fr))]">
            <Stat label="Всего" value={achievements.length} />
            <Stat label="В этом году" value={achievements.filter((a) => a.achieved_on.startsWith(thisYear)).length} />
            <div className="h-glass h-rise p-4">
              <p className="h-sub mb-2 text-xs">Медали</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                {tierCounts(achievements).map(({ tier, count }) => (
                  <span key={tier.key} className="flex items-center gap-1.5 text-sm">
                    <span className="h-3.5 w-3.5 rounded-full" style={{ background: `conic-gradient(from 200deg, ${tier.light}, ${tier.mid}, ${tier.dark}, ${tier.mid}, ${tier.light})`, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.2)' }} />
                    {count}
                  </span>
                ))}
              </div>
            </div>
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

          {years.map((year) => {
            const items = achievements.filter((a) => a.achieved_on.startsWith(year));
            return (
              <section key={year}>
                <div className="mb-3 flex items-baseline gap-2 px-1">
                  <h2 className="text-lg font-medium">{year}</h2>
                  <span className="h-sub text-xs">{items.length}</span>
                </div>
                <ul className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(9.5rem,1fr))] sm:gap-4 sm:[grid-template-columns:repeat(auto-fill,minmax(12.5rem,1fr))]">
                  {items.map((a, index) => (
                    <li
                      key={a.id}
                      data-medal-host
                      className="group h-glass h-rise relative flex flex-col items-center px-4 pb-4 pt-6 text-center"
                      style={{
                        animationDelay: `${Math.min(index, 10) * 70}ms`,
                        backgroundImage: `radial-gradient(ellipse 80% 55% at 50% 24%, color-mix(in srgb, ${tierStyle(a.medal).glow} 26%, transparent), transparent 70%)`,
                      }}
                    >
                      <Medal3D award={a.award} tier={a.medal} emblem={a.emblem} area={a.area} size={104} />
                      <p className="mt-2 text-sm font-medium leading-snug">{a.title}</p>
                      {a.description && <p className="h-sub mt-1 line-clamp-2 text-xs">{a.description}</p>}
                      <p className="h-sub mt-1 text-xs">
                        {formatDay(a.achieved_on)}
                        {a.goal_id && ' · из цели'}
                      </p>
                      <span className="h-chip mt-3 whitespace-nowrap px-2.5 py-1 text-[11px] text-[var(--h-sub)]">{areaLabel(a.area)}</span>
                      <button
                        type="button"
                        onClick={() => remove(a.id)}
                        className="h-sub absolute right-3 top-3 opacity-0 transition-opacity hover:text-[var(--h-danger)] focus:opacity-100 group-hover:opacity-100"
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
