export type ArchiveType = "book" | "podcast" | "note" | "knowledge";

export type TypeDef = {
  key: ArchiveType;
  /** Название вкладки */
  tab: string;
  /** Название одной записи этого вида */
  single: string;
  /** Подпись кнопки «Добавить …» */
  addLabel: string;
  /** Книги и подкасты имеют статус, оценку и даты; заметки и знания нет */
  consumable: boolean;
  /** Как называется поле creator */
  creatorLabel: string | null;
};

export const TYPES: TypeDef[] = [
  { key: "book", tab: "Книги", single: "Книга", addLabel: "Добавить книгу", consumable: true, creatorLabel: "Автор" },
  { key: "podcast", tab: "Подкасты", single: "Подкаст", addLabel: "Добавить подкаст", consumable: true, creatorLabel: "Шоу" },
  { key: "note", tab: "Заметки", single: "Заметка", addLabel: "Добавить заметку", consumable: false, creatorLabel: null },
  { key: "knowledge", tab: "Знания", single: "Знание", addLabel: "Добавить знание", consumable: false, creatorLabel: null },
];

export function typeDef(key: string): TypeDef | undefined {
  return TYPES.find((type) => type.key === key);
}

/** Порядок статусов в фильтрах и форме. */
export const STATUS_ORDER = ["in_progress", "planned", "done", "dropped"] as const;

const STATUS_LABELS: Record<string, Record<string, string>> = {
  book: { planned: "Хочу", in_progress: "Читаю", done: "Прочитано", dropped: "Бросил" },
  podcast: { planned: "Хочу", in_progress: "Слушаю", done: "Прослушано", dropped: "Бросил" },
};

export function statusLabel(type: string, status: string | null): string {
  if (!status) return "";
  return STATUS_LABELS[type]?.[status] ?? status;
}

const MAX_TAGS = 10;
const MAX_TAG_LENGTH = 30;

/** «Привычки, психология , привычки» → ["привычки", "психология"]: строчные, без повторов, не больше 10. */
export function parseTags(input: string): string[] {
  const seen = new Set<string>();
  for (const part of input.split(/[,;\n]/)) {
    const tag = part.trim().toLowerCase().replace(/^#/, "").slice(0, MAX_TAG_LENGTH).trim();
    if (tag) seen.add(tag);
    if (seen.size >= MAX_TAGS) break;
  }
  return [...seen];
}

export function formatTags(tags: string[] | null | undefined): string {
  return (tags ?? []).join(", ");
}

/** Поиск по подстроке без учёта регистра: название, автор, текст и теги. Пустой запрос подходит всему. */
export function matchesQuery(
  item: { title: string; creator: string | null; body: string | null; tags: string[] | null },
  query: string,
): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const haystack = [item.title, item.creator ?? "", item.body ?? "", (item.tags ?? []).join(" ")]
    .join("\n")
    .toLowerCase();
  return haystack.includes(needle);
}

/** Склонение по-русски: 1 запись, 2 записи, 5 записей, 21 запись. */
export function plural(count: number, one: string, few: string, many: string): string {
  const n = Math.abs(count) % 100;
  const last = n % 10;
  if (n > 10 && n < 20) return many;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
}
