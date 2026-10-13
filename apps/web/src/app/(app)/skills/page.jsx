'use client';

import { useMemo, useState } from 'react';
import { Brain, Plus } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import SegmentedTabs from '@/components/ui/SegmentedTabs';
import { PracticeForm, SkillForm } from '@/components/skills/SkillForms';
import { PracticeStrip, SkillCard } from '@/components/skills/SkillCard';
import { GlassPanel } from '@/components/home/HomeWidgets';
import { useArchiveItems } from '@/hooks/useArchive';
import { useGoalSteps, useGoals } from '@/hooks/useGoals';
import { clearSkillsCache, useSkillSessions, useSkills } from '@/hooks/useSkills';
import { goalProgress } from '@/lib/goals-progress';
import { sessionApi } from '@/lib/skills';
import { SKILL_STATUSES, formatHours, formatSpan, skillStats } from '@/lib/skills-catalog';
import { practiceSeries } from '@/lib/home';
import { todayISO } from '@/lib/doit-dates';

import { BUTTON, BUTTON_SIZE } from '@/components/ui/styles';
export default function SkillsPage() {
  const skillsQuery = useSkills();
  const sessionsQuery = useSkillSessions();
  const goalsQuery = useGoals();
  const stepsQuery = useGoalSteps();
  const archiveQuery = useArchiveItems();
  const [filter, setFilter] = useState('active');
  const [expanded, setExpanded] = useState(() => new Set());
  const [modal, setModal] = useState(null); // 'skill' | { skill } | { practice }
  const [error, setError] = useState(null);

  const today = todayISO();
  const skills = useMemo(() => skillsQuery.data ?? [], [skillsQuery.data]);
  const sessions = useMemo(() => sessionsQuery.data ?? [], [sessionsQuery.data]);
  const goals = useMemo(() => goalsQuery.data ?? [], [goalsQuery.data]);
  const steps = useMemo(() => stepsQuery.data ?? [], [stepsQuery.data]);
  const archive = useMemo(() => archiveQuery.data ?? [], [archiveQuery.data]);
  const isLoading = skillsQuery.isLoading || sessionsQuery.isLoading;
  const hasError = skillsQuery.isError || sessionsQuery.isError;

  const itemsById = useMemo(() => new Map(archive.map((item) => [item.id, item])), [archive]);
  const materialsAll = useMemo(() => archive.filter((item) => item.type === 'book' || item.type === 'podcast'), [archive]);

  const bySkill = useMemo(() => {
    const map = new Map();
    for (const skill of skills) {
      const own = sessions.filter((s) => s.skill_id === skill.id);
      map.set(skill.id, {
        sessions: own,
        stats: skillStats(own, today),
        practice: practiceSeries(own, today, 30),
        goals: goals
          .filter((g) => g.skill_id === skill.id)
          .map((goal) => ({
            goal,
            percent: goalProgress(goal, steps.filter((s) => s.goal_id === goal.id)).percent,
          })),
        materials: archive.filter((item) => item.skill_id === skill.id),
      });
    }
    return map;
  }, [skills, sessions, goals, steps, archive, today]);

  const totals = useMemo(() => {
    const all = skillStats(sessions, today);
    return {
      last30: all.last30Minutes,
      last7: all.last7Minutes,
      active: skills.filter((s) => s.status === 'active').length,
      series: practiceSeries(sessions, today, 30),
    };
  }, [sessions, skills, today]);

  const counts = Object.fromEntries(SKILL_STATUSES.map(({ key }) => [key, skills.filter((s) => s.status === key).length]));
  const visible = skills.filter((s) => s.status === filter);

  function reload() {
    clearSkillsCache();
    skillsQuery.refetch();
    sessionsQuery.refetch();
  }

  function removeSession(session) {
    setError(null);
    sessionApi
      .remove(session.id)
      .then(reload)
      .catch((err) => {
        console.error('Delete session failed:', err);
        setError('Не удалось удалить занятие. Попробуйте ещё раз.');
      });
  }

  function toggle(id) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const editingSkill = modal && typeof modal === 'object' && modal.skill ? modal.skill : null;
  const practiceSkill = modal && typeof modal === 'object' && modal.practice ? modal.practice : null;
  const modalTitle = practiceSkill ? `Практика · ${practiceSkill.title}` : editingSkill ? 'Изменить навык' : 'Новый навык';

  const subtitle = isLoading ? '' : `${totals.active} учу · ${formatHours(totals.last30)} ч за 30 дней`;

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">Навыки</h1>
          {subtitle && <p className="h-sub mt-1 text-sm">{subtitle}</p>}
        </div>
        <button type="button" onClick={() => setModal('skill')} className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}>
          <Plus size={16} /> Добавить навык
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
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <GlassPanel icon={Brain} title="Практика за 30 дней" period="все навыки">
              <p className="text-[26px] font-light leading-none">
                {formatSpan(totals.last30)} <span className="h-sub text-xs">за месяц</span>
              </p>
              {totals.last30 > 0 ? (
                <div className="mt-4">
                  <PracticeStrip points={totals.series} className="h-9" />
                  <div className="h-sub mt-1 flex justify-between text-[10px]">
                    <span>{totals.series[0].day.slice(8, 10)}.{totals.series[0].day.slice(5, 7)}</span>
                    <span>сегодня</span>
                  </div>
                </div>
              ) : (
                <p className="h-sub mt-3 text-sm">Запишите первое занятие кнопкой «Практика» у навыка.</p>
              )}
            </GlassPanel>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-1">
              <GlassPanel icon={Brain} title="Практика за неделю">
                <p className="text-[26px] font-light leading-none">{formatSpan(totals.last7)}</p>
              </GlassPanel>
              <GlassPanel icon={Brain} title="Активных навыков">
                <p className="text-[26px] font-light leading-none">{totals.active}</p>
              </GlassPanel>
            </div>
          </div>

          <SegmentedTabs
            items={SKILL_STATUSES.map(({ key, label }) => ({ key, label: `${label} ${counts[key]}` }))}
            activeKey={filter}
            onChange={setFilter}
          />

          {visible.length === 0 ? (
            <div className="h-glass p-6">
              <p className="h-sub text-sm">{skills.length === 0 ? 'Пока нет навыков.' : 'В этом списке пока пусто.'}</p>
              {skills.length === 0 && (
                <button type="button" onClick={() => setModal('skill')} className={`${BUTTON.primary} ${BUTTON_SIZE.sm} mt-3`}>
                  <Plus size={15} /> Добавить первый навык
                </button>
              )}
            </div>
          ) : (
            <ul className="grid items-start gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,22rem),1fr))]">
              {visible.map((skill) => {
                const data = bySkill.get(skill.id);
                return (
                  <SkillCard
                    key={skill.id}
                    skill={skill}
                    stats={data.stats}
                    goals={data.goals}
                    materials={data.materials}
                    sessions={data.sessions}
                    practice={data.stats.totalMinutes > 0 ? data.practice : null}
                    itemsById={itemsById}
                    expanded={expanded.has(skill.id)}
                    onToggle={() => toggle(skill.id)}
                    onEdit={(s) => setModal({ skill: s })}
                    onPractice={(s) => setModal({ practice: s })}
                    onRemoveSession={removeSession}
                  />
                );
              })}
            </ul>
          )}
        </div>
      )}

      <Modal open={modal != null} onClose={() => setModal(null)} title={modal ? modalTitle : ''}>
        {practiceSkill ? (
          <PracticeForm
            skill={practiceSkill}
            materials={materialsAll}
            onCancel={() => setModal(null)}
            onSaved={() => {
              setModal(null);
              reload();
            }}
          />
        ) : modal ? (
          <SkillForm
            key={editingSkill?.id ?? 'new'}
            skill={editingSkill ?? undefined}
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
