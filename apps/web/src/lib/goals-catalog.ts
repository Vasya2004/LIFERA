/** Сферы целей и достижений. Совпадают со сферами «персонажа». База проверяет только формат ключа. */
export const AREAS: { key: string; label: string }[] = [
  { key: "health", label: "Здоровье" },
  { key: "capital", label: "Капитал" },
  { key: "skills", label: "Навыки" },
  { key: "knowledge", label: "Знания" },
  { key: "other", label: "Другое" },
];

/** Статусы, которые можно выставить вручную. «Достигнута» ставится только кнопкой «Достигнута». */
export const MANUAL_STATUSES: { key: string; label: string }[] = [
  { key: "active", label: "Идёт" },
  { key: "paused", label: "На паузе" },
  { key: "dropped", label: "Отказался" },
];

export function areaLabel(key: string): string {
  return AREAS.find((area) => area.key === key)?.label ?? key;
}
