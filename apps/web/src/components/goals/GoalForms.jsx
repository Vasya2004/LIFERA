'use client';

import { INPUT_CLASS, BUTTON, BUTTON_SIZE } from '@/components/ui/styles';
import { useState } from 'react';
import { Crown, Gem, Medal, Plus, Shield, Star, Trophy, X } from 'lucide-react';
import Medal3D, { EMBLEM_ICONS } from '@/components/medal/Medal3D';
import { AWARDS, EMBLEMS, TIERS, awardShape, resolveEmblem, tierStyle } from '@/lib/medals';

const AWARD_ICONS = { medal: Medal, cup: Trophy, shield: Shield, star: Star, crown: Crown, gem: Gem };
import { achievementApi, goalApi } from '@/lib/goals';
import { AREAS, MANUAL_STATUSES } from '@/lib/goals-catalog';
import { todayISO } from '@/lib/doit-dates';

const INPUT = INPUT_CLASS;
const LABEL = 'mb-1 block text-sm font-medium';

function num(value) {
  return value === '' || value == null ? null : Number(value);
}

function Field({ label, children }) {
  return (
    <div>
      <label className={LABEL}>{label}</label>
      {children}
    </div>
  );
}

function NumberInput({ value, onChange, placeholder }) {
  return (
    <input
      type="number"
      inputMode="decimal"
      step="any"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={INPUT}
    />
  );
}

function AreaSelect({ value, onChange }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={INPUT}>
      {AREAS.map((area) => (
        <option key={area.key} value={area.key}>
          {area.label}
        </option>
      ))}
    </select>
  );
}

/** Общая обвязка: блокировка кнопок на время сохранения и показ ошибки. */
function useAction(onDone) {
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function run(work) {
    setError(null);
    setBusy(true);
    try {
      const message = await work();
      if (message) {
        setError(message);
        return;
      }
      onDone();
    } catch (err) {
      console.error('Goals action failed:', err);
      setError('Не удалось выполнить действие. Попробуйте ещё раз.');
    } finally {
      setBusy(false);
    }
  }

  return { error, busy, run };
}

function FormButtons({ onCancel, busy, extra }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex gap-2">{extra}</div>
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className="rounded-lg px-3 py-2 text-sm">
          Отмена
        </button>
        <button
          type="submit"
          disabled={busy}
          className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}
        >
          {busy ? 'Сохраняю…' : 'Сохранить'}
        </button>
      </div>
    </div>
  );
}

/** Новая цель или правка существующей (передайте goal). Этапы при правке меняются на карточке цели. */
export function GoalForm({ goal, skills = [], onSaved, onCancel }) {
  const editing = Boolean(goal);
  const [form, setForm] = useState({
    title: goal?.title ?? '',
    description: goal?.description ?? '',
    area: goal?.area ?? 'other',
    status: goal?.status ?? 'active',
    target_date: goal?.target_date ?? '',
    start_value: goal?.start_value != null ? String(goal.start_value) : '',
    current_value: goal?.current_value != null ? String(goal.current_value) : '',
    target_value: goal?.target_value != null ? String(goal.target_value) : '',
    unit: goal?.unit ?? '',
    skill_id: goal?.skill_id ?? '',
  });
  const [steps, setSteps] = useState(['']);
  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));
  const { error, busy, run } = useAction(onSaved);

  function submit() {
    return run(async () => {
      if (!form.title.trim()) return 'Введите название цели';
      const start = num(form.start_value);
      const target = num(form.target_value);
      const current = num(form.current_value);
      if ((start === null) !== (target === null)) {
        return editing
          ? 'Для числовой цели нужны и «Было вначале», и «Цель»'
          : 'Для числовой цели нужны и «Сейчас», и «Цель»';
      }

      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        area: form.area,
        target_date: form.target_date || null,
        unit: form.unit.trim() || null,
        start_value: start,
        // при создании «сейчас» — это и начало, и текущее значение
        current_value: editing ? (target === null ? null : current) : start,
        target_value: target,
        skill_id: form.skill_id || null,
      };

      if (editing) {
        if (goal.status !== 'achieved') payload.status = form.status;
        await goalApi.update(goal.id, payload);
      } else {
        await goalApi.create(payload, steps);
      }
      return null;
    });
  }

  const reopen = useAction(onSaved);
  const remove = useAction(onSaved);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="space-y-4"
    >
      <Field label="Название">
        <input
          value={form.title}
          onChange={(e) => set('title')(e.target.value)}
          placeholder="Вес 72 кг"
          className={INPUT}
          autoFocus
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Сфера">
          <AreaSelect value={form.area} onChange={set('area')} />
        </Field>
        <Field label="Срок (необязательно)">
          <input
            type="date"
            value={form.target_date}
            onChange={(e) => set('target_date')(e.target.value)}
            className={INPUT}
          />
        </Field>
      </div>

      <div>
        <label className={LABEL}>Число (необязательно)</label>
        <div className={`grid gap-2 ${editing ? 'grid-cols-4' : 'grid-cols-3'}`}>
          <NumberInput
            value={form.start_value}
            onChange={set('start_value')}
            placeholder={editing ? 'Было вначале' : 'Сейчас'}
          />
          {editing && <NumberInput value={form.current_value} onChange={set('current_value')} placeholder="Сейчас" />}
          <NumberInput value={form.target_value} onChange={set('target_value')} placeholder="Цель" />
          <input
            value={form.unit}
            onChange={(e) => set('unit')(e.target.value)}
            placeholder="кг, ₽…"
            className={INPUT}
          />
        </div>
      </div>

      <Field label="Описание (необязательно)">
        <input value={form.description} onChange={(e) => set('description')(e.target.value)} className={INPUT} />
      </Field>

      {skills.length > 0 && (
        <Field label="Навык (необязательно)">
          <select value={form.skill_id} onChange={(e) => set('skill_id')(e.target.value)} className={INPUT}>
            <option value="">Без навыка</option>
            {skills
              .filter((skill) => skill.status !== 'archived' || skill.id === form.skill_id)
              .map((skill) => (
                <option key={skill.id} value={skill.id}>
                  {skill.title}
                </option>
              ))}
          </select>
        </Field>
      )}

      {editing && goal.status !== 'achieved' && (
        <Field label="Статус">
          <select value={form.status} onChange={(e) => set('status')(e.target.value)} className={INPUT}>
            {MANUAL_STATUSES.map((status) => (
              <option key={status.key} value={status.key}>
                {status.label}
              </option>
            ))}
          </select>
        </Field>
      )}

      {!editing && (
        <div>
          <label className={LABEL}>Этапы (необязательно)</label>
          <div className="space-y-2">
            {steps.map((step, index) => (
              <div key={index} className="flex gap-2">
                <input
                  value={step}
                  onChange={(e) => setSteps((prev) => prev.map((s, i) => (i === index ? e.target.value : s)))}
                  placeholder={`Этап ${index + 1}`}
                  className={INPUT}
                />
                {steps.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setSteps((prev) => prev.filter((_, i) => i !== index))}
                    className="rounded-lg p-2 text-[var(--h-sub)] hover:text-[var(--h-text)]"
                    aria-label="Убрать этап"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() => setSteps((prev) => [...prev, ''])}
              className="flex items-center gap-1 text-sm text-[var(--h-sub)] hover:text-[var(--h-text)]"
            >
              <Plus size={14} /> Добавить этап
            </button>
          </div>
        </div>
      )}

      {(error || reopen.error || remove.error) && (
        <p className="text-sm text-[var(--h-danger)]">{error || reopen.error || remove.error}</p>
      )}

      <FormButtons
        onCancel={onCancel}
        busy={busy || reopen.busy || remove.busy}
        extra={
          editing && (
            <>
              {goal.status === 'achieved' && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Вернуть цель в работу? Достижение, созданное из неё, будет удалено.')) {
                      reopen.run(async () => {
                        await goalApi.reopen(goal.id);
                        return null;
                      });
                    }
                  }}
                  className="rounded-lg border px-3 py-2 text-sm"
                >
                  Вернуть в работу
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Удалить цель вместе с этапами? Достижение, если оно есть, останется.')) {
                    remove.run(async () => {
                      await goalApi.remove(goal.id);
                      return null;
                    });
                  }
                }}
                className="rounded-lg px-3 py-2 text-sm text-[var(--h-danger)]"
              >
                Удалить
              </button>
            </>
          )
        }
      />
    </form>
  );
}

/** Своё достижение, не связанное с целью. Металл и эмблему можно выбрать: их видно на живой медали сверху. */
export function AchievementForm({ onSaved, onCancel }) {
  const [form, setForm] = useState({ title: '', description: '', area: 'other', achieved_on: todayISO() });
  // Пока не выбрано, в базу уходит пусто и показывается золото с эмблемой по сфере
  const [award, setAward] = useState(null);
  const [medal, setMedal] = useState(null);
  const [emblem, setEmblem] = useState(null);
  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));
  const { error, busy, run } = useAction(onSaved);
  const shownEmblem = resolveEmblem(emblem, form.area);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          if (!form.title.trim()) return 'Введите название достижения';
          await achievementApi.create({
            title: form.title.trim(),
            description: form.description.trim() || null,
            area: form.area,
            achieved_on: form.achieved_on,
            award: award ?? undefined,
            medal: medal ?? undefined,
            emblem: emblem ?? undefined,
          });
          return null;
        });
      }}
      className="space-y-4"
    >
      <div data-medal-host className="flex flex-col items-center gap-2 rounded-2xl border border-[var(--h-border)] bg-[var(--h-chip)] px-4 pb-4 pt-5">
        <Medal3D award={award} tier={medal} emblem={shownEmblem} area={form.area} size={104} />
        <p className="h-sub mt-1 max-w-full truncate text-sm">{form.title.trim() || 'Так будет выглядеть ваша медаль'}</p>
      </div>

      <Field label="Что достигнуто">
        <input
          value={form.title}
          onChange={(e) => set('title')(e.target.value)}
          placeholder="Пробежал первые 10 км"
          className={INPUT}
          autoFocus
        />
      </Field>

      <Field label="Награда">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6" role="radiogroup" aria-label="Форма награды">
          {AWARDS.map((item) => {
            const Icon = AWARD_ICONS[item.key];
            const active = awardShape(award) === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setAward(item.key)}
                className="flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-xs transition-colors"
                style={{ borderColor: active ? 'var(--h-accent)' : 'var(--h-border)', background: active ? 'var(--h-chip)' : 'transparent', color: active ? 'var(--h-accent)' : 'var(--h-sub)' }}
              >
                <Icon size={18} strokeWidth={1.9} />
                {item.label}
              </button>
            );
          })}
        </div>
      </Field>

      <Field label="Металл">
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Металл медали">
          {TIERS.map((tier) => {
            const active = tierStyle(medal).key === tier.key;
            return (
              <button
                key={tier.key}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setMedal(tier.key)}
                className="flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors"
                style={{ borderColor: active ? 'var(--h-accent)' : 'var(--h-border)', background: active ? 'var(--h-chip)' : 'transparent' }}
              >
                <span
                  className="h-4 w-4 rounded-full"
                  style={{ background: `conic-gradient(from 200deg, ${tier.light}, ${tier.mid}, ${tier.dark}, ${tier.mid}, ${tier.light})`, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.2)' }}
                />
                {tier.label}
              </button>
            );
          })}
        </div>
      </Field>

      <Field label="Эмблема">
        <div className="grid grid-cols-6 gap-2" role="radiogroup" aria-label="Эмблема медали">
          {EMBLEMS.map((item) => {
            const Icon = EMBLEM_ICONS[item.key];
            const active = shownEmblem === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={item.label}
                title={item.label}
                onClick={() => setEmblem(item.key)}
                className="flex h-10 items-center justify-center rounded-xl border transition-colors"
                style={{ borderColor: active ? 'var(--h-accent)' : 'var(--h-border)', background: active ? 'var(--h-chip)' : 'transparent', color: active ? 'var(--h-accent)' : 'var(--h-sub)' }}
              >
                <Icon size={18} strokeWidth={1.9} />
              </button>
            );
          })}
        </div>
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Сфера">
          <AreaSelect value={form.area} onChange={set('area')} />
        </Field>
        <Field label="Дата">
          <input
            type="date"
            value={form.achieved_on}
            onChange={(e) => set('achieved_on')(e.target.value)}
            className={INPUT}
          />
        </Field>
      </div>
      <Field label="Описание (необязательно)">
        <input value={form.description} onChange={(e) => set('description')(e.target.value)} className={INPUT} />
      </Field>
      {error && <p className="text-sm text-[var(--h-danger)]">{error}</p>}
      <FormButtons onCancel={onCancel} busy={busy} />
    </form>
  );
}
