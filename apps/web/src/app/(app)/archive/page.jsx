'use client';

import { useMemo, useState } from 'react';
import { Book, Lightbulb, Mic, Pencil, Plus, Search, StickyNote } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import { ArchiveForm } from '@/components/archive/ArchiveForms';
import UserMediaImage from '@/components/UserMediaImage';
import { clearArchiveItemsCache, useArchiveItems } from '@/hooks/useArchive';
import { useSkills } from '@/hooks/useSkills';
import { STATUS_ORDER, TYPES, matchesQuery, plural, statusLabel, typeDef } from '@/lib/archive-catalog';

const ICONS = { book: Book, podcast: Mic, note: StickyNote, knowledge: Lightbulb };

function formatDay(day) {
  return new Date(`${day}T00:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

function TagList({ tags, activeTag, onPick }) {
  if (!tags || tags.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <button
          key={tag}
          type="button"
          onClick={() => onPick(activeTag === tag ? null : tag)}
          className={`rounded-md border px-1.5 py-0.5 text-xs ${
            activeTag === tag ? 'border-black bg-black text-white' : 'text-neutral-500 hover:bg-neutral-50'
          }`}
        >
          {tag}
        </button>
      ))}
    </div>
  );
}

function ConsumableCard({ item, derivedCount, activeTag, onPickTag, onEdit }) {
  const Icon = ICONS[item.type] ?? Book;
  const meta = [
    item.creator,
    item.status === 'done' && item.finished_on
      ? `закончил ${formatDay(item.finished_on)}`
      : item.started_on
        ? `с ${formatDay(item.started_on)}`
        : null,
  ].filter(Boolean);

  return (
    <li className="flex gap-4 rounded-3xl border border-neutral-200 bg-white p-4 shadow-[0_8px_30px_rgba(24,24,27,0.04)]">
      <div className="flex h-16 w-11 shrink-0 items-center justify-center rounded-md border bg-neutral-50 text-neutral-400">
        {item.cover_url ? (
          <UserMediaImage src={item.cover_url} alt="" className="h-full w-full rounded-md object-cover" />
        ) : (
          <Icon size={18} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="font-medium">{item.title}</p>
          <div className="flex shrink-0 items-center gap-2 text-xs text-neutral-500">
            <span>
              {statusLabel(item.type, item.status)}
              {item.rating != null && ` · ${String(item.rating).replace('.', ',')} из 10`}
            </span>
            <button
              type="button"
              onClick={() => onEdit(item)}
              className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900"
              aria-label="Изменить"
            >
              <Pencil size={14} />
            </button>
          </div>
        </div>
        {meta.length > 0 && <p className="mt-0.5 text-xs text-neutral-500">{meta.join(' · ')}</p>}
        {item.body && <p className="mt-1 line-clamp-2 text-sm text-neutral-600">{item.body}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <TagList tags={item.tags} activeTag={activeTag} onPick={onPickTag} />
          {derivedCount > 0 && (
            <span className="ml-auto text-xs text-neutral-400">
              {derivedCount} {plural(derivedCount, 'запись', 'записи', 'записей')} из этого источника
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

function NoteRow({ item, source, activeTag, onPickTag, onEdit, showType }) {
  return (
    <li className="px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 font-medium">{item.title}</p>
        <span className="flex shrink-0 items-center gap-2 text-xs text-neutral-500">
          {showType && (typeDef(item.type)?.single ?? item.type)}
          {formatDay(item.created_at.slice(0, 10))}
          <button
            type="button"
            onClick={() => onEdit(item)}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900"
            aria-label="Изменить"
          >
            <Pencil size={14} />
          </button>
        </span>
      </div>
      {item.body && <p className="mt-0.5 line-clamp-3 whitespace-pre-line text-sm text-neutral-600">{item.body}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <TagList tags={item.tags} activeTag={activeTag} onPick={onPickTag} />
        {source && <span className="text-xs text-neutral-400">из «{source.title}»</span>}
      </div>
    </li>
  );
}

export default function ArchivePage() {
  const query = useArchiveItems();
  const skillsQuery = useSkills();
  const [tab, setTab] = useState('book');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [tag, setTag] = useState(null);
  const [modal, setModal] = useState(null); // { type } для новой записи или { item } для правки

  const items = useMemo(() => query.data ?? [], [query.data]);
  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const derivedCounts = useMemo(() => {
    const counts = new Map();
    for (const item of items) {
      if (item.source_item_id) counts.set(item.source_item_id, (counts.get(item.source_item_id) ?? 0) + 1);
    }
    return counts;
  }, [items]);

  const def = typeDef(tab);
  const searching = search.trim().length > 0;

  const visible = useMemo(() => {
    const base = searching ? items : items.filter((item) => item.type === tab);
    return base
      .filter((item) => matchesQuery(item, search))
      .filter((item) => (tag ? item.tags.includes(tag) : true))
      .filter((item) => (searching || !def?.consumable || statusFilter === 'all' ? true : item.status === statusFilter));
  }, [items, tab, search, tag, statusFilter, searching, def]);

  const statusCounts = useMemo(() => {
    const counts = {};
    for (const item of items) {
      if (item.type === tab && item.status) counts[item.status] = (counts[item.status] ?? 0) + 1;
    }
    return counts;
  }, [items, tab]);

  const sourceOptions = items.filter((item) => ['book', 'podcast', 'note'].includes(item.type));
  const editingItem = modal?.item ?? null;
  const modalType = editingItem?.type ?? modal?.type;
  const modalTitle = editingItem ? 'Изменить запись' : def?.addLabel ?? 'Новая запись';

  function reload() {
    clearArchiveItemsCache();
    query.refetch();
  }

  return (
    <div>
      <div className="mb-8 flex items-end justify-between gap-4">
        <div><p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-400">Знания и заметки</p><h1 className="text-3xl font-semibold tracking-[-0.035em]">Архив</h1></div>
        <button
          type="button"
          onClick={() => setModal({ type: tab })}
          className="flex items-center gap-2 rounded-2xl bg-neutral-950 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-neutral-800"
        >
          <Plus size={16} /> {def?.addLabel}
        </button>
      </div>

      <div className="mb-4 flex w-fit max-w-full flex-wrap gap-1 rounded-2xl border border-neutral-200 bg-neutral-50 p-1.5">
        {TYPES.map((type) => (
          <button
            key={type.key}
            type="button"
            onClick={() => {
              setTab(type.key);
              setStatusFilter('all');
              setTag(null);
              setSearch('');
            }}
            className={`rounded-xl px-3.5 py-2 text-sm font-medium transition ${
              tab === type.key && !searching ? 'bg-neutral-950 text-white shadow-sm' : 'text-neutral-500 hover:bg-white hover:text-neutral-900'
            }`}
          >
            {type.tab}
          </button>
        ))}
      </div>

      <div className="mb-4 flex items-center gap-2.5 rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm shadow-sm focus-within:border-neutral-400">
        <Search size={16} className="shrink-0 text-neutral-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Поиск по всему архиву: названия, заметки, теги"
          className="w-full bg-transparent outline-none"
        />
      </div>

      {tag && (
        <p className="mb-3 text-xs text-neutral-500">
          Тег «{tag}»{' '}
          <button type="button" onClick={() => setTag(null)} className="underline">
            сбросить
          </button>
        </p>
      )}

      {!searching && def?.consumable && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {[['all', 'Все', items.filter((i) => i.type === tab).length], ...STATUS_ORDER.map((s) => [s, statusLabel(tab, s), statusCounts[s] ?? 0])].map(
            ([key, label, count]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`rounded-md px-2.5 py-1 text-xs ${
                  statusFilter === key ? 'bg-neutral-900 text-white' : 'text-neutral-500 hover:bg-neutral-100'
                }`}
              >
                {label} {count}
              </button>
            ),
          )}
        </div>
      )}

      {query.isError ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          Не удалось загрузить архив. Обновите страницу.
        </p>
      ) : query.isLoading ? (
        <p className="text-sm text-neutral-500">Загрузка…</p>
      ) : visible.length === 0 ? (
        <p className="text-sm text-neutral-500">
          {searching || tag ? 'Ничего не найдено.' : items.some((i) => i.type === tab) ? 'В этом списке пока пусто.' : 'Пока ничего нет. Добавьте первую запись.'}
        </p>
      ) : searching || !def?.consumable ? (
        <ul className="divide-y rounded-xl border">
          {visible.map((item) => (
            <NoteRow
              key={item.id}
              item={item}
              source={item.source_item_id ? byId.get(item.source_item_id) : null}
              activeTag={tag}
              onPickTag={setTag}
              onEdit={(it) => setModal({ item: it })}
              showType={searching}
            />
          ))}
        </ul>
      ) : (
        <ul className="space-y-3">
          {visible.map((item) => (
            <ConsumableCard
              key={item.id}
              item={item}
              derivedCount={derivedCounts.get(item.id) ?? 0}
              activeTag={tag}
              onPickTag={setTag}
              onEdit={(it) => setModal({ item: it })}
            />
          ))}
        </ul>
      )}

      <Modal open={modal != null} onClose={() => setModal(null)} title={modal ? modalTitle : ''}>
        {modal && (
          <ArchiveForm
            key={editingItem?.id ?? `new-${modalType}`}
            type={modalType}
            item={editingItem ?? undefined}
            sourceOptions={sourceOptions}
            skills={skillsQuery.data ?? []}
            onCancel={() => setModal(null)}
            onSaved={() => {
              setModal(null);
              reload();
            }}
          />
        )}
      </Modal>
    </div>
  );
}
