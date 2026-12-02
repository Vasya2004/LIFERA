// Доступ ИИ к блокам: хранится в user_settings['ai.hidden_modules'] (список закрытых блоков).
// Правила те же, что в мосте (apps/mcp/src/util.ts): нет настройки — закрыты дневник и архив;
// деньги и настройки закрыты всегда.

export const AI_HIDDEN_KEY = "ai.hidden_modules";

/** Закрыто, пока владелец ничего не сохранял. */
export const DEFAULT_HIDDEN: readonly string[] = ["journal", "wishlist", "archive"];

/** Блоки, которые владелец может открывать и закрывать для ИИ. */
export const TOGGLEABLE_MODULES: readonly { key: string; label: string }[] = [
  { key: "journal", label: "Дневник" },
  { key: "wishlist", label: "Вишлист" },
  { key: "health", label: "Здоровье" },
  { key: "goals", label: "Цели и достижения" },
  { key: "skills", label: "Навыки" },
  { key: "archive", label: "Архив" },
  { key: "vaultera", label: "Впечатления" },
  { key: "doit", label: "DOIT (привычки)" },
];

/** Блоки, закрытые всегда и не переключаемые. */
export const LOCKED_MODULES: readonly { key: string; label: string }[] = [
  { key: "wealthera", label: "Капитал (деньги)" },
  { key: "settings", label: "Настройки" },
];

const TOGGLEABLE_KEYS = new Set(TOGGLEABLE_MODULES.map((m) => m.key));

/** Какие из переключаемых блоков закрыты. Нет настройки (не список) — значения по умолчанию. */
export function closedModules(setting: unknown): string[] {
  const saved = Array.isArray(setting) ? setting.filter((x): x is string => typeof x === "string") : [...DEFAULT_HIDDEN];
  return TOGGLEABLE_MODULES.map((m) => m.key).filter((key) => saved.includes(key));
}

/** Что сохранить в базу: только известные блоки, без повторов, в порядке списка. */
export function normalizeClosed(keys: unknown): string[] | null {
  if (!Array.isArray(keys) || keys.length > TOGGLEABLE_MODULES.length) return null;
  if (!keys.every((k) => typeof k === "string" && TOGGLEABLE_KEYS.has(k))) return null;
  return TOGGLEABLE_MODULES.map((m) => m.key).filter((key) => keys.includes(key));
}
