// Сводка по архиву для плиток над списком: книги, прочитанное за год, подкасты, заметки и знания, теги.

export type ArchiveItemLite = {
  type: string;
  status: string | null;
  finished_on: string | null;
  tags: string[] | null;
};

export type ArchiveStats = {
  total: number;
  books: number;
  booksReading: number;
  /** Прочитанные книги, у которых дата окончания в текущем году. */
  booksFinishedThisYear: number;
  podcasts: number;
  notesAndKnowledge: number;
  /** Сколько разных тегов во всём архиве. */
  tags: number;
};

export function archiveStats(items: readonly ArchiveItemLite[], today: string): ArchiveStats {
  const year = today.slice(0, 4);
  const books = items.filter((i) => i.type === "book");
  return {
    total: items.length,
    books: books.length,
    booksReading: books.filter((i) => i.status === "in_progress").length,
    booksFinishedThisYear: books.filter((i) => i.status === "done" && i.finished_on !== null && i.finished_on.startsWith(year)).length,
    podcasts: items.filter((i) => i.type === "podcast").length,
    notesAndKnowledge: items.filter((i) => i.type === "note" || i.type === "knowledge").length,
    tags: new Set(items.flatMap((i) => i.tags ?? [])).size,
  };
}
