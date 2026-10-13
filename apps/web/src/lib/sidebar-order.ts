/** Ключ в user_settings, где лежит порядок блоков боковой панели (массив ключей блоков). */
export const SIDEBAR_ORDER_KEY = "sidebar.order";

/** Приводит сохранённое значение к списку строк; всё остальное — пустой порядок. */
export function parseOrder(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

/**
 * Сортирует блоки по сохранённому порядку. Блоки, которых в порядке
 * нет (например, новые), остаются в конце в исходной последовательности; лишние ключи в порядке игнорируются.
 */
export function applyOrder<T extends { key: string }>(items: T[], order: unknown): T[] {
  const saved = parseOrder(order);
  const rank = (key: string) => {
    const index = saved.indexOf(key);
    return index === -1 ? saved.length : index;
  };
  return items
    .map((item, position) => ({ item, position }))
    .sort((a, b) => rank(a.item.key) - rank(b.item.key) || a.position - b.position)
    .map(({ item }) => item);
}
