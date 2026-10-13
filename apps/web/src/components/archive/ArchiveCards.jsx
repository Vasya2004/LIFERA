'use client';

import { Book, Lightbulb, Mic, Pencil, StickyNote } from 'lucide-react';
import UserMediaImage from '@/components/UserMediaImage';
import { plural, statusLabel, typeDef } from '@/lib/archive-catalog';

const ICONS = { book: Book, podcast: Mic, note: StickyNote, knowledge: Lightbulb };

export function formatDay(day) {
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
          className={`rounded-lg border px-2 py-0.5 text-[11px] transition-colors ${
            activeTag === tag
              ? 'border-transparent bg-[var(--h-accent)] text-white'
              : 'border-[var(--h-border)] text-[var(--h-sub)] hover:bg-[var(--h-chip)] hover:text-[var(--h-text)]'
          }`}
        >
          {tag}
        </button>
      ))}
    </div>
  );
}

function EditButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-sub rounded-lg p-1.5 transition-colors hover:bg-[var(--h-chip)] hover:text-[var(--h-text)]"
      aria-label="Изменить"
    >
      <Pencil size={14} />
    </button>
  );
}

/** Книга или подкаст: обложка, статус таблеткой, оценка, даты, теги. */
export function ConsumableCard({ item, derivedCount, activeTag, onPickTag, onEdit }) {
  const Icon = ICONS[item.type] ?? Book;
  const meta = [
    item.creator,
    item.status === 'done' && item.finished_on
      ? `закончил ${formatDay(item.finished_on)}`
      : item.started_on
        ? `с ${formatDay(item.started_on)}`
        : null,
  ].filter(Boolean);
  const inProgress = item.status === 'in_progress';

  return (
    <li className="h-glass h-rise flex gap-3.5 p-4">
      <div className="flex h-[68px] w-[46px] shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-[var(--h-border)] bg-[var(--h-chip)] text-[var(--h-sub)]">
        {item.cover_url ? (
          <UserMediaImage src={item.cover_url} alt="" className="h-full w-full object-cover" />
        ) : (
          <Icon size={18} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-[15px] font-medium">{item.title}</p>
          <div className="flex shrink-0 items-center gap-1">
            {item.status && (
              <span
                className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] ${
                  inProgress ? 'text-white' : 'h-chip text-[var(--h-sub)]'
                }`}
                style={inProgress ? { background: 'linear-gradient(135deg, var(--h-accent-2), var(--h-accent))' } : undefined}
              >
                {statusLabel(item.type, item.status)}
                {item.rating != null && ` · ${String(item.rating).replace('.', ',')} из 10`}
              </span>
            )}
            <EditButton onClick={() => onEdit(item)} />
          </div>
        </div>
        {meta.length > 0 && <p className="h-sub mt-0.5 text-xs">{meta.join(' · ')}</p>}
        {item.body && <p className="h-sub mt-1.5 line-clamp-2 text-sm">{item.body}</p>}
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <TagList tags={item.tags} activeTag={activeTag} onPick={onPickTag} />
          {derivedCount > 0 && (
            <span className="h-sub ml-auto text-xs">
              {derivedCount} {plural(derivedCount, 'запись', 'записи', 'записей')} из этого источника
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

/** Заметка или знание: плитка с названием, датой, текстом и тегами. */
export function NoteCard({ item, source, activeTag, onPickTag, onEdit, showType }) {
  return (
    <li className="h-glass h-rise p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 font-medium">{item.title}</p>
        <span className="h-sub flex shrink-0 items-center gap-1 text-xs">
          {showType && <span className="h-chip px-2 py-0.5 text-[10px]">{typeDef(item.type)?.single ?? item.type}</span>}
          {formatDay(item.created_at.slice(0, 10))}
          <EditButton onClick={() => onEdit(item)} />
        </span>
      </div>
      {item.body && <p className="h-sub mt-1 line-clamp-4 whitespace-pre-line text-sm">{item.body}</p>}
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <TagList tags={item.tags} activeTag={activeTag} onPick={onPickTag} />
        {source && <span className="h-sub ml-auto text-xs">из «{source.title}»</span>}
      </div>
    </li>
  );
}
