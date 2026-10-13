'use client';

import { INPUT_CLASS, BUTTON, BUTTON_SIZE } from '@/components/ui/styles';
import { useState } from 'react';
import { archiveApi } from '@/lib/archive';
import { STATUS_ORDER, formatTags, parseTags, statusLabel, typeDef } from '@/lib/archive-catalog';
import { todayISO } from '@/lib/doit-dates';

const INPUT = INPUT_CLASS;
const LABEL = 'mb-1 block text-sm font-medium';

const TITLE_LABEL = {
  book: 'Название',
  podcast: 'Название выпуска или шоу',
  note: 'Заголовок',
  knowledge: 'Суть (коротко)',
};
const BODY_LABEL = {
  book: 'Мои заметки о книге',
  podcast: 'Мои заметки',
  note: 'Текст',
  knowledge: 'Подробнее',
};

function Field({ label, children }) {
  return (
    <div>
      <label className={LABEL}>{label}</label>
      {children}
    </div>
  );
}

/** Запись архива: новая (передайте type) или правка (передайте item). sourceOptions — записи, которые можно указать источником. */
export function ArchiveForm({ type, item, sourceOptions = [], skills = [], onSaved, onCancel }) {
  const editing = Boolean(item);
  const kind = item?.type ?? type;
  const def = typeDef(kind);
  const [form, setForm] = useState({
    title: item?.title ?? '',
    creator: item?.creator ?? '',
    body: item?.body ?? '',
    status: item?.status ?? (def?.consumable ? 'planned' : ''),
    rating: item?.rating != null ? String(item.rating) : '',
    started_on: item?.started_on ?? '',
    finished_on: item?.finished_on ?? '',
    url: item?.url ?? '',
    tags: formatTags(item?.tags),
    source_item_id: item?.source_item_id ?? '',
    skill_id: item?.skill_id ?? '',
  });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  // Выбор статуса сам подставляет даты: «читаю» → начал сегодня, «прочитано» → закончил сегодня.
  function changeStatus(status) {
    setForm((prev) => ({
      ...prev,
      status,
      started_on: status === 'in_progress' && !prev.started_on ? todayISO() : prev.started_on,
      finished_on: status === 'done' && !prev.finished_on ? todayISO() : prev.finished_on,
    }));
  }

  async function submit() {
    setError(null);
    if (!form.title.trim()) {
      setError('Введите название');
      return;
    }
    const rating = form.rating === '' ? null : Number(form.rating);
    if (rating !== null && (!Number.isFinite(rating) || rating < 1 || rating > 10)) {
      setError('Оценка — число от 1 до 10');
      return;
    }
    if (form.started_on && form.finished_on && form.finished_on < form.started_on) {
      setError('Дата окончания не может быть раньше даты начала');
      return;
    }

    const payload = {
      type: kind,
      title: form.title.trim(),
      creator: def?.consumable ? form.creator.trim() || null : null,
      body: form.body.trim() || null,
      status: def?.consumable ? form.status || null : null,
      rating: def?.consumable ? rating : null,
      started_on: def?.consumable ? form.started_on || null : null,
      finished_on: def?.consumable ? form.finished_on || null : null,
      url: def?.consumable ? form.url.trim() || null : null,
      tags: parseTags(form.tags),
      source_item_id: !def?.consumable ? form.source_item_id || null : null,
      skill_id: form.skill_id || null,
    };

    setBusy(true);
    try {
      if (editing) await archiveApi.update(item.id, payload);
      else await archiveApi.create(payload);
      onSaved();
    } catch (err) {
      console.error('Archive save failed:', err);
      setError('Не удалось сохранить. Попробуйте ещё раз.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm('Удалить запись? Знания, которые на неё ссылались, останутся без источника.')) return;
    setBusy(true);
    try {
      await archiveApi.remove(item.id);
      onSaved();
    } catch (err) {
      console.error('Archive delete failed:', err);
      setError('Не удалось удалить. Попробуйте ещё раз.');
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="space-y-4"
    >
      <Field label={TITLE_LABEL[kind] ?? 'Название'}>
        <input value={form.title} onChange={(e) => set('title')(e.target.value)} className={INPUT} autoFocus />
      </Field>

      {def?.consumable && (
        <>
          <Field label={def.creatorLabel}>
            <input value={form.creator} onChange={(e) => set('creator')(e.target.value)} className={INPUT} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Статус">
              <select value={form.status} onChange={(e) => changeStatus(e.target.value)} className={INPUT}>
                {STATUS_ORDER.map((status) => (
                  <option key={status} value={status}>
                    {statusLabel(kind, status)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Оценка, от 1 до 10">
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                min="1"
                max="10"
                value={form.rating}
                onChange={(e) => set('rating')(e.target.value)}
                className={INPUT}
              />
            </Field>
            <Field label="Начал">
              <input type="date" value={form.started_on} onChange={(e) => set('started_on')(e.target.value)} className={INPUT} />
            </Field>
            <Field label="Закончил">
              <input type="date" value={form.finished_on} onChange={(e) => set('finished_on')(e.target.value)} className={INPUT} />
            </Field>
          </div>
          <Field label="Ссылка (необязательно)">
            <input value={form.url} onChange={(e) => set('url')(e.target.value)} placeholder="https://" className={INPUT} />
          </Field>
        </>
      )}

      <Field label={BODY_LABEL[kind] ?? 'Текст'}>
        <textarea
          value={form.body}
          onChange={(e) => set('body')(e.target.value)}
          rows={kind === 'note' ? 6 : 3}
          className={INPUT}
        />
      </Field>

      {!def?.consumable && (
        <Field label="Источник (необязательно)">
          <select
            value={form.source_item_id}
            onChange={(e) => set('source_item_id')(e.target.value)}
            className={INPUT}
          >
            <option value="">Без источника</option>
            {sourceOptions
              .filter((option) => option.id !== item?.id)
              .map((option) => (
                <option key={option.id} value={option.id}>
                  {option.title}
                  {option.creator ? ` · ${option.creator}` : ''}
                </option>
              ))}
          </select>
        </Field>
      )}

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

      <Field label="Теги через запятую">
        <input
          value={form.tags}
          onChange={(e) => set('tags')(e.target.value)}
          placeholder="привычки, психология"
          className={INPUT}
        />
      </Field>

      {error && <p className="text-sm text-[var(--h-danger)]">{error}</p>}

      <div className="flex items-center justify-between gap-2">
        <div>
          {editing && (
            <button type="button" onClick={remove} disabled={busy} className="rounded-lg px-3 py-2 text-sm text-[var(--h-danger)]">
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
            disabled={busy}
            className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}
          >
            {busy ? 'Сохраняю…' : 'Сохранить'}
          </button>
        </div>
      </div>
    </form>
  );
}
