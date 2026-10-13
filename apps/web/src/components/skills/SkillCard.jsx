'use client';

import { ChevronDown, ChevronUp, Pencil, Play, Trash2 } from 'lucide-react';
import { BUTTON, BUTTON_SIZE } from '@/components/ui/styles';
import { plural, statusLabel } from '@/lib/archive-catalog';
import { waveHeights } from '@/lib/home-charts';
import { daysAgoLabel, formatSpan, levelSegments } from '@/lib/skills-catalog';

export function formatDay(day) {
  return new Date(`${day}T00:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

/** Десять делений уровня: достигнутые оранжевые, до цели полупрозрачные, остальные пустые. */
export function LevelBar({ level, target }) {
  const styles = {
    filled: { background: 'linear-gradient(90deg, var(--h-accent-2), var(--h-accent))' },
    target: { background: 'var(--h-accent)', opacity: 0.28 },
    empty: { background: 'var(--h-dim)' },
  };
  return (
    <div className="mt-3 flex gap-[3px]" aria-hidden="true">
      {levelSegments(level, target).map((kind, index) => (
        <span key={index} className="h-[7px] flex-1 rounded-[3px]" style={styles[kind]} />
      ))}
    </div>
  );
}

/** Тонкие полоски практики по дням: оранжевая, если в этот день были занятия. */
export function PracticeStrip({ points, className = 'h-6' }) {
  const values = points.map((p) => p.value ?? 0);
  const heights = waveHeights(values);
  return (
    <div className={`flex items-center justify-between ${className}`} role="img" aria-label="Практика по дням">
      {heights.map((h, i) => (
        <span
          key={points[i].day}
          className="w-[5px] flex-none rounded-full"
          style={{ height: `${Math.round(h * 100)}%`, background: values[i] > 0 ? 'var(--h-accent)' : 'var(--h-dim)' }}
        />
      ))}
    </div>
  );
}

function Block({ title, children }) {
  return (
    <div>
      <p className="h-sub mb-1 text-xs">{title}</p>
      {children}
    </div>
  );
}

export function SkillCard({ skill, stats, goals, materials, sessions, itemsById, practice, expanded, onToggle, onEdit, onPractice, onRemoveSession }) {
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
    <li className={`h-glass h-rise p-4 ${expanded ? 'sm:col-span-full' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[15px] font-medium">{skill.title}</p>
          {skill.description && <p className="h-sub mt-0.5 text-sm">{skill.description}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onEdit(skill)}
            className="h-sub rounded-lg p-1.5 transition-colors hover:bg-[var(--h-chip)] hover:text-[var(--h-text)]"
            aria-label="Изменить навык"
          >
            <Pencil size={15} />
          </button>
          {skill.status === 'active' && (
            <button type="button" onClick={() => onPractice(skill)} className={`${BUTTON.primary} ${BUTTON_SIZE.sm}`}>
              <Play size={13} /> Практика
            </button>
          )}
        </div>
      </div>

      <LevelBar level={skill.level} target={skill.target_level} />
      <div className="h-sub mt-1.5 flex flex-wrap justify-between gap-x-3 text-xs">
        <span>{levelText}</span>
        <span>
          {formatSpan(stats.totalMinutes)} всего · {formatSpan(stats.last30Minutes)} за 30 дней
        </span>
      </div>

      {practice && (
        <div className="mt-3">
          <PracticeStrip points={practice} />
        </div>
      )}

      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="h-sub text-xs">{[daysAgoLabel(stats.daysSinceLast), ...counts].join(' · ')}</p>
        <button type="button" onClick={onToggle} className="h-sub flex items-center gap-1 text-xs hover:text-[var(--h-text)]">
          {expanded ? 'Свернуть' : 'Подробнее'} {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>
      </div>

      {expanded && (
        <div className="mt-4 grid gap-6 border-t border-[var(--h-border)] pt-4 sm:grid-cols-2">
          <div className="space-y-4">
            <Block title="Цели навыка">
              {goals.length === 0 ? (
                <p className="h-sub text-sm">Нет привязанных целей. Привяжите цель в её форме.</p>
              ) : (
                <ul>
                  {goals.map(({ goal, percent }) => (
                    <li key={goal.id} className="border-t border-[var(--h-border)] py-2 first:border-t-0">
                      <div className="flex justify-between gap-2 text-sm">
                        <span className="min-w-0 truncate">{goal.title}</span>
                        <span className="h-sub shrink-0 text-xs">{goal.status === 'achieved' ? 'достигнута' : `${percent}%`}</span>
                      </div>
                      <div className="mt-1 h-1 overflow-hidden rounded-full bg-[var(--h-dim)]">
                        <div className="h-full rounded-full" style={{ width: `${percent}%`, background: 'linear-gradient(90deg, var(--h-accent-2), var(--h-accent))' }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Block>
            <Block title="Материалы из архива">
              {materials.length === 0 ? (
                <p className="h-sub text-sm">Нет привязанных материалов. Привяжите запись в её форме.</p>
              ) : (
                <ul>
                  {materials.map((item) => (
                    <li key={item.id} className="border-t border-[var(--h-border)] py-2 text-sm first:border-t-0">
                      {item.title}
                      <span className="h-sub ml-1.5 text-xs">
                        {item.type === 'book' ? 'книга' : item.type === 'podcast' ? 'подкаст' : item.type}
                        {item.status ? ` · ${statusLabel(item.type, item.status).toLowerCase()}` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Block>
          </div>
          <Block title="Последние занятия">
            {sessions.length === 0 ? (
              <p className="h-sub text-sm">Занятий пока нет.</p>
            ) : (
              <ul>
                {sessions.slice(0, 6).map((session) => (
                  <li key={session.id} className="group flex items-start justify-between gap-2 border-t border-[var(--h-border)] py-2 text-sm first:border-t-0">
                    <div className="min-w-0">
                      <p>
                        {formatSpan(session.minutes)}
                        {session.note ? ` · ${session.note}` : ''}
                      </p>
                      {session.source_item_id && itemsById.get(session.source_item_id) && (
                        <p className="h-sub text-xs">по «{itemsById.get(session.source_item_id).title}»</p>
                      )}
                    </div>
                    <span className="h-sub flex shrink-0 items-center gap-2 text-xs">
                      {formatDay(session.practiced_on)}
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Удалить занятие?')) onRemoveSession(session);
                        }}
                        className="opacity-0 transition-opacity hover:text-[var(--h-danger)] focus:opacity-100 group-hover:opacity-100"
                        aria-label="Удалить занятие"
                      >
                        <Trash2 size={13} />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Block>
        </div>
      )}
    </li>
  );
}
