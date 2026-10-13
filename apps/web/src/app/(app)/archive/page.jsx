'use client';

import { useMemo, useState } from 'react';
import { BookOpen, BookCheck, Mic, NotebookPen, Plus, Search } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import SegmentedTabs from '@/components/ui/SegmentedTabs';
import { ArchiveForm } from '@/components/archive/ArchiveForms';
import { ConsumableCard, NoteCard } from '@/components/archive/ArchiveCards';
import { GlassPanel } from '@/components/home/HomeWidgets';
import { clearArchiveItemsCache, useArchiveItems } from '@/hooks/useArchive';
import { useSkills } from '@/hooks/useSkills';
import { STATUS_ORDER, TYPES, matchesQuery, plural, statusLabel, typeDef } from '@/lib/archive-catalog';
import { archiveStats } from '@/lib/archive-stats';
import { todayISO } from '@/lib/doit-dates';

import { BUTTON, BUTTON_SIZE } from '@/components/ui/styles';

const ARCHIVE_TABS = TYPES.filter((type) => type.key !== 'knowledge');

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

  const stats = useMemo(() => archiveStats(items, todayISO()), [items]);
  const sourceOptions = items.filter((item) => ['book', 'podcast', 'note'].includes(item.type));
  const editingItem = modal?.item ?? null;
  const modalType = editingItem?.type ?? modal?.type;
  const modalTitle = editingItem ? 'Изменить запись' : def?.addLabel ?? 'Новая запись';

  function reload() {
    clearArchiveItemsCache();
    query.refetch();
  }

  const subtitle = query.isLoading || items.length === 0 ? '' : `${stats.total} ${plural(stats.total, 'запись', 'записи', 'записей')}${stats.tags > 0 ? ` · ${stats.tags} ${plural(stats.tags, 'тег', 'тега', 'тегов')}` : ''}`;

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">Архив</h1>
          {subtitle && <p className="h-sub mt-1 text-sm">{subtitle}</p>}
        </div>
        <button type="button" onClick={() => setModal({ type: tab })} className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}>
          <Plus size={16} /> {def?.addLabel}
        </button>
      </header>

      {!query.isLoading && items.length > 0 && (
        <div className="mb-5 grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,11rem),1fr))]">
          <GlassPanel icon={BookOpen} title="Книги">
            <p className="text-[26px] font-light leading-none">
              {stats.books} {stats.booksReading > 0 && <span className="h-sub text-xs">читаю {stats.booksReading}</span>}
            </p>
          </GlassPanel>
          <GlassPanel icon={BookCheck} title="Прочитано в этом году">
            <p className="text-[26px] font-light leading-none">{stats.booksFinishedThisYear}</p>
          </GlassPanel>
          <GlassPanel icon={Mic} title="Подкасты">
            <p className="text-[26px] font-light leading-none">{stats.podcasts}</p>
          </GlassPanel>
          <GlassPanel icon={NotebookPen} title="Заметки и знания">
            <p className="text-[26px] font-light leading-none">{stats.notesAndKnowledge}</p>
          </GlassPanel>
        </div>
      )}

      <SegmentedTabs
        className="mb-4"
        items={ARCHIVE_TABS.map((type) => ({ key: type.key, label: type.tab }))}
        activeKey={searching ? null : tab}
        onChange={(key) => {
          setTab(key);
          setStatusFilter('all');
          setTag(null);
          setSearch('');
        }}
      />

      <div className="h-chip mb-4 !flex w-full items-center gap-2.5 !rounded-2xl px-4 py-3 text-sm focus-within:border-[var(--h-accent)]">
        <Search size={16} className="h-sub shrink-0" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Поиск по всему архиву: названия, заметки, теги"
          className="w-full !border-0 !bg-transparent outline-none"
        />
      </div>

      {tag && (
        <p className="h-sub mb-3 text-xs">
          Тег «{tag}»{' '}
          <button type="button" onClick={() => setTag(null)} className="underline underline-offset-2 hover:text-[var(--h-text)]">
            сбросить
          </button>
        </p>
      )}

      {!searching && def?.consumable && (
        <SegmentedTabs
          className="mb-4"
          items={[['all', 'Все', items.filter((i) => i.type === tab).length], ...STATUS_ORDER.map((st) => [st, statusLabel(tab, st), statusCounts[st] ?? 0])].map(
            ([key, label, count]) => ({ key, label: `${label} ${count}` }),
          )}
          activeKey={statusFilter}
          onChange={setStatusFilter}
        />
      )}

      {query.isError ? (
        <p className="rounded-2xl border border-red-300/60 bg-red-500/15 px-4 py-2 text-sm">Не удалось загрузить архив. Обновите страницу.</p>
      ) : query.isLoading ? (
        <p className="h-sub text-sm">Загрузка…</p>
      ) : visible.length === 0 ? (
        <div className="h-glass p-6">
          <p className="h-sub text-sm">
            {searching || tag
              ? 'Ничего не найдено.'
              : items.some((i) => i.type === tab)
                ? 'В этом списке пока пусто.'
                : 'Пока ничего нет. Добавьте первую запись кнопкой сверху.'}
          </p>
        </div>
      ) : searching || !def?.consumable ? (
        <ul className="grid items-start gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,20rem),1fr))]">
          {visible.map((item) => (
            <NoteCard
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
        <ul className="grid items-start gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,22rem),1fr))]">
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
