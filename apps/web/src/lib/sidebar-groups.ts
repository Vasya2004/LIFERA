// Группы боковой панели. Порядок самих групп фиксирован, а порядок разделов внутри группы берётся
// из сохранённого порядка пользователя (Настройки → «Порядок блоков»).

export type SidebarGroup<T> = { title: string; items: T[] };

const GROUPS: readonly { title: string; keys: readonly string[] }[] = [
  { title: "Сегодня", keys: ["doit"] },
  { title: "Тело и ум", keys: ["health", "goals", "achievements", "skills"] },
  { title: "Жизнь", keys: ["archive", "journal", "vaultera", "wishlist", "wealthera"] },
];

/**
 * Раскладывает уже упорядоченные разделы по группам. Раздел, которого нет ни в одной группе
 * (например, новый блок), попадает в последнюю группу, чтобы не пропасть из меню.
 * Пустые группы не возвращаются.
 */
export function groupSections<T extends { key: string }>(ordered: readonly T[]): SidebarGroup<T>[] {
  const known = new Set(GROUPS.flatMap((g) => g.keys));
  const result: SidebarGroup<T>[] = GROUPS.map((group) => ({
    title: group.title,
    items: ordered.filter((item) => group.keys.includes(item.key)),
  }));
  const orphans = ordered.filter((item) => !known.has(item.key));
  result[result.length - 1].items.push(...orphans);
  return result.filter((group) => group.items.length > 0);
}
