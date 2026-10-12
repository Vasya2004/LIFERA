'use client';

import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import { PracticeForm, SkillForm } from '@/components/skills/SkillForms';
import { useArchiveItems } from '@/hooks/useArchive';
import { useGoalSteps, useGoals } from '@/hooks/useGoals';
import { clearSkillsCache, useSkillSessions, useSkills } from '@/hooks/useSkills';
import { plural, statusLabel } from '@/lib/archive-catalog';
import { goalProgress } from '@/lib/goals-progress';
import { sessionApi } from '@/lib/skills';
import {
  SKILL_STATUSES,
  daysAgoLabel,
  formatHours,
  formatSpan,
  levelSegments,
  skillStats,
} from '@/lib/skills-catalog';
import { todayISO } from '@/lib/doit-dates';

function formatDay(day) {
  return new Date(`${day}T00:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

function LevelBar({ level, target }) {
  const colors = { filled: 'bg-neutral-900', target: 'bg-neutral-300', empty: 'bg-neutral-100' };
  return (
    <div className="mt-2 flex gap-0.5" aria-hidden="true">
      {levelSegments(level, target).map((kind, index) => (
        <div key={index} className={`h-1.5 flex-1 rounded-sm ${colors[kind]}`} />
      ))}
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-3xl border border-neutral-200 bg-white px-5 py-4 shadow-[0_8px_30px_rgba(24,24,27,0.04)]">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="mt-0.5 text-xl font-semibold">{value}</p>
    </div>
  );
}

function SkillCard({ skill, stats, goals, materials, sessions, itemsById, expanded, onToggle, onEdit, onPractice, onRemoveSession }) {
  const levelText =
    skill.level != null
      ? `Уровень ${skill.level} из 10${skill.target_level != null ? `, цель ${skill.target_level}` : ''}`
      : skill.target_level != null
        ? `Цель: уровень ${skill.target_level}`
        : 'Уровень не задан';
  const counts = [
    goals.length > 0 && `${goals.length} ${plural(goals.length, 'цель', 'цели', 'целей')}`,
    materials.length > 0 && `${materials.length} ${plural(materials.length, 'материал', 'материала', 'материалов')}`,
  ].filter(Boolean);

  return (
    <li className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_8px_30px_rgba(24,24,27,0.04)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">{skill.title}</p>
          {skill.description && <p className="mt-0.5 text-sm text-neutral-500">{skill.description}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onEdit(skill)}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900"
            aria-label="Изменить навык"
          >
            <Pencil size={15} />
          </button>
          {skill.status === 'active' && (
            <button
              type="button"
              onClick={() => onPractice(skill)}
              className="flex items-center gap-1.5 rounded-lg bg-black px-3 py-1.5 text-sm text-white"
            >
              <Play size={13} /> Практика
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 flex justify-between gap-3 text-xs text-neutral-500">
        <span>{levelText}</span>
        <span>
          {formatSpan(stats.totalMinutes)} всего · {formatSpan(stats.last30Minutes)} за 30 дней
        </span>
      </div>
      <LevelBar level={skill.level} target={skill.target_level} />

      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-xs text-neutral-500">
          {[daysAgoLabel(stats.daysSinceLast), ...counts].join(' · ')}
        </p>
        <button
          type="button"
          onClick={onToggle}
          className="flex items-center gap-1 text-xs text-neutral-500 hover:text-neutral-900"
        >
          {expanded ? 'Свернуть' : 'Подробнее'} {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>
      </div>

      {expanded && (
        <div className="mt-4 grid gap-5 border-t pt-4 sm:grid-cols-2">
          <div className="space-y-4">
            <div>
              <p className="mb-1 text-xs font-medium text-neutral-500">Цели навыка</p>
              {goals.length === 0 ? (
                <p className="text-sm text-neutral-400">Нет привязанных целей. Привяжите цель в её форме.</p>
              ) : (
                <ul className="divide-y">
                  {goals.map(({ goal, percent }) => (
                    <li key={goal.id} className="py-1.5">
                      <div className="flex justify-between gap-2 text-sm">
                        <span className="min-w-0 truncate">{goal.title}</span>
                        <span className="shrink-0 text-xs text-neutral-500">{goal.status === 'achieved' ? 'достигнута' : `${percent}%`}</span>
                      </div>
                      <div className="mt-1 h-1 overflow-hidden rounded-full bg-neutral-100">
                        <div className="h-full rounded-full bg-neutral-900" style={{ width: `${percent}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <p className="mb-1 text-xs font-medium text-neutral-500">Материалы из архива</p>
              {materials.length === 0 ? (
                <p className="text-sm text-neutral-400">Нет привязанных материалов. Привяжите запись в её форме.</p>
              ) : (
                <ul className="divide-y">
                  {materials.map((item) => (
                    <li key={item.id} className="py-1.5 text-sm">
                      {item.title}
                      <span className="ml-1.5 text-xs text-neutral-400">
                        {item.type === 'book' ? 'книга' : item.type === 'podcast' ? 'подкаст' : item.type}
                        {item.status ? ` · ${statusLabel(item.type, item.status).toLowerCase()}` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div>
            <p className="mb-1 text-xs font-medium text-neutral-500">Последние занятия</p>
            {sessions.length === 0 ? (
              <p className="text-sm text-neutral-400">Занятий пока нет.</p>
            ) : (
              <ul className="divide-y">
                {sessions.slice(0, 6).map((session) => (
                  <li key={session.id} className="flex items-start justify-between gap-2 py-1.5 text-sm">
                    <div className="min-w-0">
                      <p>
                        {formatSpan(session.minutes)}
                        {session.note ? ` · ${session.note}` : ''}
                      </p>
                      {session.source_item_id && itemsById.get(session.source_item_id) && (
                        <p className="text-xs text-neutral-400">по «{itemsById.get(session.source_item_id).title}»</p>
                      )}
                    </div>
                    <span className="flex shrink-0 items-center gap-2 text-xs text-neutral-500">
                      {formatDay(session.practiced_on)}
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Удалить занятие?')) onRemoveSession(session);
                        }}
                        className="text-neutral-300 hover:text-red-600"
                        aria-label="Удалить занятие"
                      >
                        <Trash2 size={13} />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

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
    return { last30: all.last30Minutes, last7: all.last7Minutes, active: skills.filter((s) => s.status === 'active').length };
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

  return (
    <div>
      <div className="mb-8 flex items-end justify-between gap-4">
        <div><p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-400">Практика и развитие</p><h1 className="text-3xl font-semibold tracking-[-0.035em]">Навыки</h1></div>
        <button
          type="button"
          onClick={() => setModal('skill')}
          className="flex items-center gap-2 rounded-2xl bg-neutral-950 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-neutral-800"
        >
          <Plus size={16} /> Добавить навык
        </button>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-3">
        <Stat label="Часов за 30 дней" value={formatHours(totals.last30)} />
        <Stat label="Практика за неделю" value={formatSpan(totals.last7)} />
        <Stat label="Активных навыков" value={totals.active} />
      </div>

      <div className="mb-5 flex w-fit gap-1 rounded-2xl border border-neutral-200 bg-neutral-50 p-1.5">
        {SKILL_STATUSES.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-xl px-3.5 py-2 text-sm font-medium transition ${
              filter === key ? 'bg-neutral-950 text-white shadow-sm' : 'text-neutral-500 hover:bg-white hover:text-neutral-900'
            }`}
          >
            {label} {counts[key]}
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
      ) : visible.length === 0 ? (
        <p className="text-sm text-neutral-500">
          {skills.length === 0 ? 'Пока нет навыков. Добавьте первый.' : 'В этом списке пока пусто.'}
        </p>
      ) : (
        <ul className="space-y-3">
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
