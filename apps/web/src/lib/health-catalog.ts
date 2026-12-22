export type MetricDef = { key: string; label: string; unit: string; step: string };

/** Показатели по дням (health_metrics). Ключи совпадают с договорённостью в миграции 0013. */
export const METRICS: MetricDef[] = [
  { key: "weight", label: "Вес", unit: "кг", step: "0.1" },
  { key: "body_fat", label: "Процент жира", unit: "%", step: "0.1" },
  { key: "resting_hr", label: "Пульс покоя", unit: "уд/мин", step: "1" },
  { key: "hrv", label: "Вариабельность пульса", unit: "мс", step: "1" },
  { key: "steps", label: "Шаги", unit: "шт", step: "1" },
  { key: "water_ml", label: "Вода", unit: "мл", step: "50" },
  { key: "caffeine_mg", label: "Кофеин", unit: "мг", step: "10" },
  { key: "bio_age", label: "Возраст здоровья (старое значение)", unit: "лет", step: "0.1" },
  { key: "stress_level", label: "Уровень напряжения", unit: "из 5", step: "1" },
  { key: "mindful_min", label: "Практики осознанности", unit: "мин", step: "1" },
];

export const MEAL_TYPES: { key: string; label: string }[] = [
  { key: "breakfast", label: "Завтрак" },
  { key: "lunch", label: "Обед" },
  { key: "dinner", label: "Ужин" },
  { key: "snack", label: "Перекус" },
];

export const WORKOUT_KINDS: { key: string; label: string }[] = [
  { key: "run", label: "Бег" },
  { key: "walk", label: "Ходьба" },
  { key: "strength", label: "Силовая" },
  { key: "cycling", label: "Велосипед" },
  { key: "swim", label: "Плавание" },
  { key: "other", label: "Другое" },
];

export function labelOf(list: { key: string; label: string }[], key: string): string {
  return list.find((item) => item.key === key)?.label ?? key;
}
