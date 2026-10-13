'use client';

import { useMemo } from 'react';
import { collectionStats } from '@/lib/collection-stats';
import { todayISO } from '@/lib/doit-dates';

function Tile({ label, children }) {
  return (
    <div className="h-glass h-rise p-4">
      <p className="h-sub text-xs">{label}</p>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

/** Плитки сводки над сеткой коллекции. Плитки с оценками показываются, только если оценки есть. */
export default function CollectionStats({ entries, dateKey }) {
  const stats = useMemo(() => collectionStats(entries, dateKey, todayISO()), [entries, dateKey]);
  if (stats.total === 0) return null;
  return (
    <div className="mb-5 grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,9.5rem),1fr))]">
      <Tile label="Всего">
        <p className="text-[26px] font-light leading-none">{stats.total}</p>
      </Tile>
      <Tile label="В этом году">
        <p className="text-[26px] font-light leading-none">{stats.thisYear}</p>
      </Tile>
      {stats.averageRating !== null && (
        <Tile label="Средняя оценка">
          <p className="text-[26px] font-light leading-none">{stats.averageRating.toString().replace('.', ',')}</p>
        </Tile>
      )}
      {stats.best && (
        <Tile label="Лучшее">
          <p className="truncate text-[15px]">
            {stats.best.title} <span className="h-sub text-xs">{stats.best.rating.toString().replace('.', ',')}</span>
          </p>
        </Tile>
      )}
    </div>
  );
}
