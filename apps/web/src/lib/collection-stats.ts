// Сводка по коллекции «Впечатлений»: сколько записей, сколько за этот год, средняя и лучшая оценка.

export type CollectionEntry = { title?: string | null; rating?: number | null } & Record<string, unknown>;

export type CollectionStats = {
  total: number;
  thisYear: number;
  /** Средняя оценка по записям, где она есть; null, если оценок нет. */
  averageRating: number | null;
  best: { title: string; rating: number } | null;
};

/**
 * dateKey: имя поля с датой записи (watched_date, travel_date, activity_date, item_date).
 * today: ГГГГ-ММ-ДД; год берётся из него, чтобы расчёт не зависел от часов компьютера.
 */
export function collectionStats(entries: readonly CollectionEntry[], dateKey: string, today: string): CollectionStats {
  const year = today.slice(0, 4);
  const rated = entries.filter((e): e is CollectionEntry & { rating: number } => typeof e.rating === "number");
  const best = rated.reduce<CollectionEntry & { rating: number } | null>((top, e) => (top === null || e.rating > top.rating ? e : top), null);
  return {
    total: entries.length,
    thisYear: entries.filter((e) => typeof e[dateKey] === "string" && (e[dateKey] as string).startsWith(year)).length,
    averageRating: rated.length === 0 ? null : Math.round((rated.reduce((sum, e) => sum + e.rating, 0) / rated.length) * 10) / 10,
    best: best ? { title: best.title ?? "Без названия", rating: best.rating } : null,
  };
}

/** 128 → «128 записей». */
export function entriesWord(n: number): string {
  const last = n % 10;
  if (n % 100 >= 11 && n % 100 <= 14) return "записей";
  if (last === 1) return "запись";
  if (last >= 2 && last <= 4) return "записи";
  return "записей";
}

/** Подпись под заголовком: «128 записей · средняя оценка 8,1». */
export function statsSubtitle(stats: CollectionStats): string {
  if (stats.total === 0) return "Пока пусто";
  const base = `${stats.total} ${entriesWord(stats.total)}`;
  return stats.averageRating === null ? base : `${base} · средняя оценка ${stats.averageRating.toString().replace(".", ",")}`;
}
