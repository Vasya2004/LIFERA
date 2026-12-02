// Справочники блоков. Совпадают с миграциями 0011 и 0013 и с apps/web/src/lib/health-catalog.ts.

export type ModuleKey = "journal" | "wishlist" | "health" | "goals" | "skills" | "archive" | "vaultera" | "doit" | "wealthera" | "settings";

/** Таблица → блок. Нужна, чтобы скрывать блоки от ИИ и показывать понятные названия. */
export const TABLE_MODULE: Record<string, ModuleKey> = {
  events: "journal",
  wishlist_items: "wishlist",
  health_metrics: "health",
  meals: "health",
  workouts: "health",
  goals: "goals",
  goal_steps: "goals",
  achievements: "goals",
  archive_items: "archive",
  skills: "skills",
  skill_sessions: "skills",
  media_entries: "vaultera",
  travel_entries: "vaultera",
  activity_entries: "vaultera",
  thing_entries: "vaultera",
  daily_habits: "doit",
  daily_habit_logs: "doit",
  creator_habits: "doit",
  creator_habit_logs: "doit",
  wealthera_accounts: "wealthera",
  wealthera_movements: "wealthera",
  wealthera_holdings: "wealthera",
  user_settings: "settings",
};

/** Блоки, которые мост не открывает никогда (в этапе 1): деньги и настройки. */
export const ALWAYS_HIDDEN: ReadonlySet<string> = new Set(["wealthera", "settings"]);

export const KNOWN_MODULES: readonly string[] = [
  "journal",
  "wishlist",
  "health",
  "goals",
  "skills",
  "archive",
  "vaultera",
  "doit",
  "wealthera",
  "settings",
];

/**
 * Блоки, закрытые от ИИ, пока пользователь сам не задал настройку ai.hidden_modules.
 * Дневник и архив содержат особенно личный текст. Чтобы открыть их, нужно явно сохранить настройку
 * без соответствующего ключа (например, пустой список).
 */
export const DEFAULT_HIDDEN_MODULES: readonly string[] = ["journal", "wishlist", "archive"];

export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"] as const;
export const WORKOUT_KINDS = ["run", "walk", "strength", "cycling", "swim", "other"] as const;

export const METRIC_UNITS: Record<string, string> = {
  sleep_hours: "ч",
  sleep_deep_hours: "ч",
  sleep_rem_hours: "ч",
  weight: "кг",
  body_fat: "%",
  resting_hr: "уд/мин",
  hrv: "мс",
  steps: "шт",
  active_kcal: "ккал",
  water_ml: "мл",
  caffeine_mg: "мг",
  bio_age: "лет",
};

/** Сферы целей и достижений (совпадают с apps/web/src/lib/goals-catalog.ts). */
export const GOAL_AREAS = ["health", "capital", "skills", "knowledge", "other"] as const;

/** Статусы, которые можно выставить вручную; «достигнута» ставится только через achieve_goal. */
export const MANUAL_GOAL_STATUSES = ["active", "paused", "dropped"] as const;
