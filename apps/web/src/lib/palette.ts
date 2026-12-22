// Быстрый поиск и команды (⌘K): список действий и переходов, фильтр по тексту, адреса найденных записей.

export type QuickKind = "journal" | "metric" | "habit" | "meal" | "workout" | "sleep" | "practice";

export type PaletteEntry = {
  id: string;
  group: "add" | "go";
  label: string;
  /** Слова, по которым запись тоже находится. */
  keywords: string;
  action: { type: "quick"; quick: QuickKind } | { type: "go"; href: string };
};

export const PALETTE_ENTRIES: readonly PaletteEntry[] = [
  { id: "add-journal", group: "add", label: "Записать мысль", keywords: "дневник мысль настроение рефлексия", action: { type: "quick", quick: "journal" } },
  { id: "add-metric", group: "add", label: "Добавить показатель", keywords: "здоровье вес пульс давление шаги", action: { type: "quick", quick: "metric" } },
  { id: "add-habit", group: "add", label: "Добавить привычку", keywords: "ритуал ежедневное действие", action: { type: "quick", quick: "habit" } },
  { id: "add-meal", group: "add", label: "Добавить еду", keywords: "еда питание калории завтрак обед ужин перекус", action: { type: "quick", quick: "meal" } },
  { id: "add-workout", group: "add", label: "Добавить тренировку", keywords: "спорт бег зал силовая йога", action: { type: "quick", quick: "workout" } },
  { id: "add-sleep", group: "add", label: "Записать сон", keywords: "спать ночь отдых", action: { type: "quick", quick: "sleep" } },
  { id: "add-practice", group: "add", label: "Записать практику навыка", keywords: "навык занятие урок тренировка навыка", action: { type: "quick", quick: "practice" } },
  { id: "go-home", group: "go", label: "Главная", keywords: "сегодня обзор", action: { type: "go", href: "/dashboard" } },
  { id: "go-review", group: "go", label: "Итоги недели", keywords: "неделя итоги обзор сравнение", action: { type: "go", href: "/review" } },
  { id: "go-habits", group: "go", label: "Привычки", keywords: "серия опыт уровень", action: { type: "go", href: "/doit/dashboard" } },
  { id: "go-health", group: "go", label: "Здоровье", keywords: "сон шаги пульс питание тренировки", action: { type: "go", href: "/health" } },
  { id: "go-goals", group: "go", label: "Цели", keywords: "этапы срок прогресс", action: { type: "go", href: "/goals" } },
  { id: "go-achievements", group: "go", label: "Достижения", keywords: "победы успехи", action: { type: "go", href: "/achievements" } },
  { id: "go-skills", group: "go", label: "Навыки", keywords: "практика уровень занятия", action: { type: "go", href: "/skills" } },
  { id: "go-vaultera", group: "go", label: "Впечатления", keywords: "кино фильмы сериалы игры путешествия вещи активности", action: { type: "go", href: "/vaultera/movies" } },
  { id: "go-wishlist", group: "go", label: "Вишлист", keywords: "желания покупки подарки хочу", action: { type: "go", href: "/wishlist" } },
  { id: "go-capital", group: "go", label: "Капитал", keywords: "деньги счета портфель активы баланс", action: { type: "go", href: "/wealthera/dashboard" } },
  { id: "go-journal", group: "go", label: "Дневник", keywords: "мысли настроение рефлексия день запись", action: { type: "go", href: "/journal" } },
  { id: "go-archive", group: "go", label: "Архив", keywords: "книги подкасты заметки знания", action: { type: "go", href: "/archive" } },
  { id: "go-areas", group: "go", label: "Области жизни", keywords: "свои разделы поля", action: { type: "go", href: "/areas" } },
  { id: "go-settings", group: "go", label: "Настройки", keywords: "профиль имя тема оформление доступ ии порядок блоков", action: { type: "go", href: "/settings" } },
];

/** Нижний регистр и «ё» как «е»: поиск не зависит от них. */
export function normalize(text: string): string {
  return text.toLowerCase().replace(/ё/g, "е").trim();
}

/** Записи, подходящие под запрос: каждое слово запроса есть в названии или ключевых словах. Начало названия идёт выше. */
export function filterEntries(entries: readonly PaletteEntry[], query: string): PaletteEntry[] {
  const tokens = normalize(query).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [...entries];
  const scored: { entry: PaletteEntry; score: number }[] = [];
  for (const entry of entries) {
    const label = normalize(entry.label);
    const haystack = `${label} ${normalize(entry.keywords)}`;
    if (!tokens.every((t) => haystack.includes(t))) continue;
    const score = tokens.every((t) => label.split(/\s+/).some((w) => w.startsWith(t))) ? 0 : 1;
    scored.push({ entry, score });
  }
  return scored.sort((a, b) => a.score - b.score).map((s) => s.entry);
}

export type TimelineRow = {
  id: string;
  module: string;
  kind: string | null;
  title: string | null;
  occurred_on: string | null;
  note: string | null;
  source_table: string | null;
};

/** Блоки, записи которых показываем в быстром поиске. Деньги, архив и настройки сюда не входят. */
export const SEARCHABLE_MODULES = ["health", "goals", "skills", "vaultera", "doit", "journal", "wishlist"] as const;

const VAULTERA_PAGES: Record<string, string> = {
  media_entries: "/vaultera/movies",
  travel_entries: "/vaultera/travel",
  activity_entries: "/vaultera/activities",
  thing_entries: "/vaultera/things",
};

/** Куда вести по найденной записи. null — страницы у блока нет, запись не показываем. */
export function timelineHref(row: Pick<TimelineRow, "module" | "source_table">): string | null {
  switch (row.module) {
    case "health":
      return "/health";
    case "goals":
      return row.source_table === "achievements" ? "/achievements" : "/goals";
    case "skills":
      return "/skills";
    case "doit":
      return "/doit/dashboard";
    case "journal":
      return "/journal";
    case "wishlist":
      return "/wishlist";
    case "vaultera":
      return (row.source_table && VAULTERA_PAGES[row.source_table]) || "/vaultera/movies";
    default:
      return null;
  }
}

const MODULE_LABELS: Record<string, string> = { health: "Здоровье", goals: "Цели", skills: "Навыки", vaultera: "Впечатления", doit: "Привычки", journal: "Дневник", wishlist: "Вишлист" };

export function moduleLabel(module: string): string {
  return MODULE_LABELS[module] ?? module;
}

/** Нажатие, открывающее палитру: ⌘K или Ctrl+K (без Alt и Shift). */
export function isPaletteHotkey(e: { key: string; metaKey: boolean; ctrlKey: boolean; altKey: boolean; shiftKey: boolean }): boolean {
  return (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k";
}

/** Условие для текстового запроса в базу: слишком короткие запросы не ищем. */
export const MIN_SEARCH_LENGTH = 2;

/** Запрос для ilike: без символов, ломающих шаблон и условие. */
export function safeLikeTerm(query: string): string {
  return query.replace(/[%_,()\\"]/g, " ").replace(/\s+/g, " ").trim();
}
