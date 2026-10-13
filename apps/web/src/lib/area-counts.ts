// Подписи областей жизни: сколько в области записей и своих полей.

export type AreaCounts = { items: number; fields: number };

/** Считает строки по life_area_id; области без строк получают нули. */
export function areaCounts(
  areaIds: readonly string[],
  items: readonly { life_area_id: string }[],
  fields: readonly { life_area_id: string }[],
): Map<string, AreaCounts> {
  const counts = new Map<string, AreaCounts>(areaIds.map((id) => [id, { items: 0, fields: 0 }]));
  for (const row of items) {
    const entry = counts.get(row.life_area_id);
    if (entry) entry.items += 1;
  }
  for (const row of fields) {
    const entry = counts.get(row.life_area_id);
    if (entry) entry.fields += 1;
  }
  return counts;
}

function word(n: number, one: string, few: string, many: string): string {
  const tail = n % 100;
  const last = n % 10;
  if (tail > 10 && tail < 20) return many;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
}

/** «12 записей · 3 поля»; пустая область — «Пока пусто». */
export function areaCaption(counts: AreaCounts): string {
  if (counts.items === 0 && counts.fields === 0) return "Пока пусто";
  const parts = [`${counts.items} ${word(counts.items, "запись", "записи", "записей")}`];
  if (counts.fields > 0) parts.push(`${counts.fields} ${word(counts.fields, "поле", "поля", "полей")}`);
  return parts.join(" · ");
}
