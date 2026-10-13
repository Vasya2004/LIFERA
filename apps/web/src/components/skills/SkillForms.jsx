'use client';

import { INPUT_CLASS, BUTTON, BUTTON_SIZE } from '@/components/ui/styles';
import { useState } from 'react';
import { sessionApi, skillApi } from '@/lib/skills';
import { QUICK_MINUTES, SKILL_STATUSES } from '@/lib/skills-catalog';
import { todayISO } from '@/lib/doit-dates';

const INPUT = INPUT_CLASS;
const LABEL = 'mb-1 block text-sm font-medium';

function Field({ label, children }) {
  return (
    <div>
      <label className={LABEL}>{label}</label>
      {children}
    </div>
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
      console.error('Skills action failed:', err);
      setError('Не удалось выполнить действие. Попробуйте ещё раз.');
    } finally {
      setBusy(false);
    }
  }

  return { error, busy, run };
}

function integerOrNull(value) {
  return value === '' || value == null ? null : Number(value);
}

/** Новый навык или правка существующего (передайте skill). */
export function SkillForm({ skill, onSaved, onCancel }) {
  const editing = Boolean(skill);
  const [form, setForm] = useState({
    title: skill?.title ?? '',
    description: skill?.description ?? '',
    status: skill?.status ?? 'active',
    level: skill?.level != null ? String(skill.level) : '',
    target_level: skill?.target_level != null ? String(skill.target_level) : '',
    started_on: skill?.started_on ?? '',
  });
  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));
  const { error, busy, run } = useAction(onSaved);
  const remove = useAction(onSaved);

  function submit() {
    return run(async () => {
      if (!form.title.trim()) return 'Введите название навыка';
      const level = integerOrNull(form.level);
      const target = integerOrNull(form.target_level);
      if (level !== null && (!Number.isInteger(level) || level < 0 || level > 10)) return 'Уровень — целое число от 0 до 10';
      if (target !== null && (!Number.isInteger(target) || target < 1 || target > 10)) {
        return 'Целевой уровень — целое число от 1 до 10';
      }
      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        status: form.status,
        level,
        target_level: target,
        started_on: form.started_on || null,
      };
      if (editing) await skillApi.update(skill.id, payload);
      else await skillApi.create(payload);
      return null;
    });
  }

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
          placeholder="Английский"
          className={INPUT}
          autoFocus
        />
      </Field>
      <Field label="Описание (необязательно)">
        <input value={form.description} onChange={(e) => set('description')(e.target.value)} className={INPUT} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Уровень сейчас, от 0 до 10">
          <input
            type="number"
            min="0"
            max="10"
            step="1"
            value={form.level}
            onChange={(e) => set('level')(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Целевой уровень, от 1 до 10">
          <input
            type="number"
            min="1"
            max="10"
            step="1"
            value={form.target_level}
            onChange={(e) => set('target_level')(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Статус">
          <select value={form.status} onChange={(e) => set('status')(e.target.value)} className={INPUT}>
            {SKILL_STATUSES.map((status) => (
              <option key={status.key} value={status.key}>
                {status.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Начал учить">
          <input type="date" value={form.started_on} onChange={(e) => set('started_on')(e.target.value)} className={INPUT} />
        </Field>
      </div>

      {(error || remove.error) && <p className="text-sm text-[var(--h-danger)]">{error || remove.error}</p>}

      <div className="flex items-center justify-between gap-2">
        <div>
          {editing && (
            <button
              type="button"
              disabled={busy || remove.busy}
              onClick={() => {
                if (
                  window.confirm(
                    'Удалить навык вместе с занятиями? Цели и материалы архива останутся, пропадёт только связь с навыком.',
                  )
                ) {
                  remove.run(async () => {
                    await skillApi.remove(skill.id);
                    return null;
                  });
                }
              }}
              className="rounded-lg px-3 py-2 text-sm text-[var(--h-danger)]"
            >
              Удалить
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="rounded-lg px-3 py-2 text-sm">
            Отмена
          </button>
          <button
            type="submit"
            disabled={busy || remove.busy}
            className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}
          >
            {busy ? 'Сохраняю…' : 'Сохранить'}
          </button>
        </div>
      </div>
    </form>
  );
}

/** Запись занятия по навыку. materials — книги и подкасты из архива (привязанные к навыку идут первыми). */
export function PracticeForm({ skill, materials = [], onSaved, onCancel }) {
  const [minutes, setMinutes] = useState(30);
  const [custom, setCustom] = useState('');
  const [day, setDay] = useState(todayISO());
  const [materialId, setMaterialId] = useState('');
  const [note, setNote] = useState('');
  const { error, busy, run } = useAction(onSaved);

  const sorted = [...materials].sort(
    (a, b) => Number(b.skill_id === skill.id) - Number(a.skill_id === skill.id) || a.title.localeCompare(b.title),
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const value = custom !== '' ? Number(custom) : minutes;
          if (!Number.isInteger(value) || value < 1 || value > 1440) {
            return 'Минуты — целое число от 1 до 1440';
          }
          await sessionApi.create({
            skill_id: skill.id,
            practiced_on: day,
            minutes: value,
            note: note.trim() || null,
            source_item_id: materialId || null,
          });
          return null;
        });
      }}
      className="space-y-4"
    >
      <Field label="Сколько минут">
        <div className="flex flex-wrap items-center gap-2">
          {QUICK_MINUTES.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setMinutes(value);
                setCustom('');
              }}
              className={`rounded-lg border px-3 py-1.5 text-sm ${
                custom === '' && minutes === value ? 'border-transparent bg-[var(--h-accent)] text-white' : 'hover:bg-[var(--h-chip)]'
              }`}
            >
              {value}
            </button>
          ))}
          <input
            type="number"
            min="1"
            max="1440"
            step="1"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="другое"
            className="w-24 rounded-lg border px-3 py-1.5 text-sm"
          />
        </div>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Дата">
          <input type="date" value={day} onChange={(e) => setDay(e.target.value)} className={INPUT} />
        </Field>
        <Field label="Материал (необязательно)">
          <select value={materialId} onChange={(e) => setMaterialId(e.target.value)} className={INPUT}>
            <option value="">Без материала</option>
            {sorted.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Заметка (необязательно)">
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Что делал" className={INPUT} />
      </Field>
      {error && <p className="text-sm text-[var(--h-danger)]">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-lg px-3 py-2 text-sm">
          Отмена
        </button>
        <button type="submit" disabled={busy} className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}>
          {busy ? 'Записываю…' : 'Записать'}
        </button>
      </div>
    </form>
  );
}
