// Данные из Apple Здоровья: каталог показателей, разбор пакетов от приложения для iPhone и сводки для страницы «Все показатели».
// Названия ключей совпадают с теми, что присылает приложение (apps/iphone/LiferaApp/Sources/HealthCatalog.swift).

export type MetricGroup = "activity" | "heart" | "sleep" | "body" | "vitals" | "mobility" | "nutrition" | "environment";

export type AppleMetricDef = {
  key: string;
  label: string;
  unit: string;
  group: MetricGroup;
  /** Знаков после запятой при показе. */
  decimals: number;
};

export const GROUPS: { key: MetricGroup; label: string }[] = [
  { key: "activity", label: "Активность" },
  { key: "heart", label: "Сердце" },
  { key: "sleep", label: "Сон" },
  { key: "body", label: "Тело" },
  { key: "vitals", label: "Жизненные показатели" },
  { key: "mobility", label: "Походка и подвижность" },
  { key: "nutrition", label: "Питание" },
  { key: "environment", label: "Окружение" },
];

export const APPLE_METRICS: readonly AppleMetricDef[] = [
  // Активность
  { key: "steps", label: "Шаги", unit: "шт", group: "activity", decimals: 0 },
  { key: "distance_km", label: "Пешком и бегом", unit: "км", group: "activity", decimals: 2 },
  { key: "cycling_km", label: "На велосипеде", unit: "км", group: "activity", decimals: 2 },
  { key: "flights", label: "Пролётов лестницы", unit: "шт", group: "activity", decimals: 0 },
  { key: "active_kcal", label: "Активная энергия", unit: "ккал", group: "activity", decimals: 0 },
  { key: "basal_kcal", label: "Базовая энергия", unit: "ккал", group: "activity", decimals: 0 },
  { key: "exercise_min", label: "Тренировочные минуты", unit: "мин", group: "activity", decimals: 0 },
  { key: "stand_min", label: "Минуты стоя", unit: "мин", group: "activity", decimals: 0 },
  { key: "stand_hours", label: "Часы с активностью стоя", unit: "шт", group: "activity", decimals: 0 },
  { key: "daylight_min", label: "Время при свете дня", unit: "мин", group: "activity", decimals: 0 },
  { key: "mindful_min", label: "Осознанность", unit: "мин", group: "activity", decimals: 0 },
  { key: "physical_effort", label: "Физическое усилие", unit: "ккал/кг·ч", group: "activity", decimals: 1 },
  { key: "running_speed", label: "Скорость бега", unit: "км/ч", group: "activity", decimals: 1 },
  { key: "running_power", label: "Мощность бега", unit: "Вт", group: "activity", decimals: 0 },
  { key: "running_stride_length", label: "Длина бегового шага", unit: "см", group: "activity", decimals: 1 },
  { key: "running_vertical_oscillation", label: "Вертикальные колебания при беге", unit: "см", group: "activity", decimals: 1 },
  { key: "running_ground_contact_time", label: "Контакт с землёй при беге", unit: "мс", group: "activity", decimals: 0 },
  // Сердце
  { key: "resting_hr", label: "Пульс покоя", unit: "уд/мин", group: "heart", decimals: 0 },
  { key: "hr_avg", label: "Пульс средний", unit: "уд/мин", group: "heart", decimals: 0 },
  { key: "hr_min", label: "Пульс минимальный", unit: "уд/мин", group: "heart", decimals: 0 },
  { key: "hr_max", label: "Пульс максимальный", unit: "уд/мин", group: "heart", decimals: 0 },
  { key: "walking_hr", label: "Пульс при ходьбе", unit: "уд/мин", group: "heart", decimals: 0 },
  { key: "hrv", label: "Вариабельность пульса", unit: "мс", group: "heart", decimals: 0 },
  { key: "hr_recovery", label: "Восстановление пульса", unit: "уд/мин", group: "heart", decimals: 0 },
  { key: "vo2max", label: "VO₂ max", unit: "мл/кг·мин", group: "heart", decimals: 1 },
  // Сон
  { key: "sleep_hours", label: "Сон", unit: "ч", group: "sleep", decimals: 1 },
  { key: "sleep_deep_hours", label: "Глубокий сон", unit: "ч", group: "sleep", decimals: 1 },
  { key: "sleep_rem_hours", label: "REM-сон", unit: "ч", group: "sleep", decimals: 1 },
  { key: "sleep_core_hours", label: "Основной сон", unit: "ч", group: "sleep", decimals: 1 },
  { key: "sleep_awake_hours", label: "Бодрствование ночью", unit: "ч", group: "sleep", decimals: 1 },
  { key: "sleep_in_bed_hours", label: "Время в постели", unit: "ч", group: "sleep", decimals: 1 },
  { key: "wrist_temp", label: "Температура запястья во сне", unit: "°C", group: "sleep", decimals: 2 },
  { key: "sleep_breathing_disturbances", label: "Нарушения дыхания во сне", unit: "шт", group: "sleep", decimals: 1 },
  // Тело
  { key: "weight", label: "Вес", unit: "кг", group: "body", decimals: 1 },
  { key: "body_fat", label: "Процент жира", unit: "%", group: "body", decimals: 1 },
  { key: "lean_mass", label: "Сухая масса", unit: "кг", group: "body", decimals: 1 },
  { key: "bmi", label: "Индекс массы тела", unit: "", group: "body", decimals: 1 },
  { key: "height", label: "Рост", unit: "см", group: "body", decimals: 0 },
  { key: "waist_circumference", label: "Обхват талии", unit: "см", group: "body", decimals: 1 },
  // Жизненные показатели
  { key: "spo2", label: "Кислород в крови", unit: "%", group: "vitals", decimals: 0 },
  { key: "resp_rate", label: "Частота дыхания", unit: "вдохов/мин", group: "vitals", decimals: 1 },
  { key: "body_temp", label: "Температура тела", unit: "°C", group: "vitals", decimals: 1 },
  { key: "bp_sys", label: "Давление верхнее", unit: "мм рт. ст.", group: "vitals", decimals: 0 },
  { key: "bp_dia", label: "Давление нижнее", unit: "мм рт. ст.", group: "vitals", decimals: 0 },
  { key: "glucose", label: "Глюкоза в крови", unit: "ммоль/л", group: "vitals", decimals: 1 },
  // Походка
  { key: "walking_speed", label: "Скорость ходьбы", unit: "км/ч", group: "mobility", decimals: 1 },
  { key: "step_length", label: "Длина шага", unit: "см", group: "mobility", decimals: 0 },
  { key: "walking_asymmetry", label: "Асимметрия шага", unit: "%", group: "mobility", decimals: 1 },
  { key: "double_support", label: "Двойная опора", unit: "%", group: "mobility", decimals: 1 },
  { key: "walking_steadiness", label: "Устойчивость при ходьбе", unit: "%", group: "mobility", decimals: 0 },
  { key: "six_min_walk", label: "Тест шестиминутной ходьбы", unit: "м", group: "mobility", decimals: 0 },
  { key: "stair_speed_up", label: "Скорость подъёма по лестнице", unit: "км/ч", group: "mobility", decimals: 1 },
  { key: "stair_speed_down", label: "Скорость спуска по лестнице", unit: "км/ч", group: "mobility", decimals: 1 },
  // Питание
  { key: "dietary_kcal", label: "Съедено", unit: "ккал", group: "nutrition", decimals: 0 },
  { key: "protein_g", label: "Белки", unit: "г", group: "nutrition", decimals: 0 },
  { key: "fat_g", label: "Жиры", unit: "г", group: "nutrition", decimals: 0 },
  { key: "carbs_g", label: "Углеводы", unit: "г", group: "nutrition", decimals: 0 },
  { key: "water_ml", label: "Вода", unit: "мл", group: "nutrition", decimals: 0 },
  { key: "caffeine_mg", label: "Кофеин", unit: "мг", group: "nutrition", decimals: 0 },
  // Окружение
  { key: "headphone_db", label: "Громкость в наушниках", unit: "дБ", group: "environment", decimals: 0 },
  { key: "environment_db", label: "Шум вокруг", unit: "дБ", group: "environment", decimals: 0 },
];

export function metricDef(key: string): AppleMetricDef | null {
  return APPLE_METRICS.find((m) => m.key === key) ?? null;
}

// ---------- Пакеты от приложения ----------

export type IncomingMetric = { day: string; metric: string; value: number; unit?: string | null };

export type IncomingWorkout = {
  external_id: string;
  performed_on: string;
  kind: string;
  title?: string | null;
  duration_min: number;
  distance_km?: number | null;
  kcal?: number | null;
  avg_hr?: number | null;
  max_hr?: number | null;
};

export type HealthBatch = { metrics?: IncomingMetric[]; workouts?: IncomingWorkout[] };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const KEY = /^[a-z][a-z0-9_]{0,47}$/;

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** Строки для таблицы health_metrics. Мусор (плохой день, ключ, не число) отбрасывается, а не падает на всём пакете. */
export function metricRows(userId: string, metrics: readonly IncomingMetric[]) {
  return metrics
    .filter((m) => DAY.test(m.day) && KEY.test(m.metric) && isFiniteNumber(m.value))
    .map((m) => ({ user_id: userId, day: m.day, metric: m.metric, value: round(m.value), unit: m.unit || null, source: "apple_health" as const }));
}

/** Строки для таблицы workouts. */
export function workoutRows(userId: string, workouts: readonly IncomingWorkout[]) {
  return workouts
    .filter((w) => w.external_id && DAY.test(w.performed_on) && KEY.test(w.kind) && isFiniteNumber(w.duration_min) && w.duration_min > 0)
    .map((w) => ({
      user_id: userId,
      performed_on: w.performed_on,
      kind: w.kind,
      title: w.title || null,
      duration_min: round(w.duration_min),
      distance_km: positive(w.distance_km),
      kcal: positive(w.kcal),
      avg_hr: positive(w.avg_hr),
      max_hr: positive(w.max_hr),
      external_id: w.external_id,
      source: "apple_health" as const,
    }));
}

function round(v: number): number {
  return Math.round(v * 1000) / 1000;
}

function positive(v: number | null | undefined): number | null {
  return isFiniteNumber(v) && v > 0 ? round(v) : null;
}

/** Подпись тренировки: день, вид и длительность в минутах. Одна и та же тренировка из двух источников даёт одну подпись. */
export function workoutSignature(w: { performed_on: string; kind: string; duration_min: number }): string {
  return `${w.performed_on}|${w.kind}|${Math.round(w.duration_min)}`;
}

/**
 * Убирает повторы: внутри пачки и против уже сохранённых. Тренировка с тем же внешним номером, что уже есть,
 * остаётся (обновится), а новая с другим номером и той же подписью считается дублем из второго источника и пропускается.
 */
export function dedupeWorkouts<T extends { external_id: string; performed_on: string; kind: string; duration_min: number }>(
  incoming: readonly T[],
  existing: readonly { external_id: string | null; performed_on: string; kind: string; duration_min: number }[],
): T[] {
  const known = new Set(existing.map((w) => w.external_id).filter((id): id is string => !!id));
  const taken = new Map<string, string>(); // подпись -> номер, который её занял
  for (const w of existing) taken.set(workoutSignature(w), w.external_id ?? "");
  const out: T[] = [];
  for (const w of incoming) {
    const signature = workoutSignature(w);
    const owner = taken.get(signature);
    if (known.has(w.external_id) || owner === undefined || owner === w.external_id) {
      out.push(w);
      taken.set(signature, w.external_id);
    }
  }
  return out;
}

export function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

// ---------- Сводки для страницы ----------

export type MetricPoint = { day: string; value: number };

export type MetricSummary = {
  def: AppleMetricDef;
  latest: MetricPoint | null;
  /** Среднее за последние 30 дней. */
  average30: number | null;
  /** Значения по дням за последние 30 дней (пустые дни = null), от старого к новому. */
  series: (number | null)[];
  days: number;
};

/** Сводка по показателю: последнее значение, среднее за 30 дней и ряд для графика. */
export function summarizeMetric(def: AppleMetricDef, points: readonly MetricPoint[], today: string): MetricSummary {
  const byDay = new Map(points.map((p) => [p.day, p.value]));
  const sorted = [...points].sort((a, b) => a.day.localeCompare(b.day));
  const latest = sorted.length ? sorted[sorted.length - 1] : null;
  const series: (number | null)[] = [];
  const values: number[] = [];
  for (let i = 29; i >= 0; i--) {
    const day = addDays(today, -i);
    const v = byDay.get(day) ?? null;
    series.push(v);
    if (v !== null) values.push(v);
  }
  return { def, latest, average30: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null, series, days: sorted.length };
}

function addDays(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

export function formatMetric(def: AppleMetricDef, value: number): string {
  return value.toLocaleString("ru-RU", { minimumFractionDigits: def.decimals, maximumFractionDigits: def.decimals });
}

/** Как часто при возврате в приложение обновлять данные. */
export const REFRESH_AFTER_MS = 30 * 60 * 1000;

/** Нужно ли обновить данные при возврате в приложение. Первый раз только по кнопке: нужно разрешение на доступ. */
export function shouldAutoRefresh(lastSync: string | null, now: number): boolean {
  if (!lastSync) return false;
  const at = Date.parse(lastSync);
  return Number.isFinite(at) && now - at > REFRESH_AFTER_MS;
}
