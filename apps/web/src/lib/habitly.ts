// Дизайн и игровая логика привычек, перенесённые из приложения Habitly (iOS).
// Чистые функции: ничего не пишут в базу. XP, уровни и достижения считаются из журнала выполнений.

export type HabitColor = { id: number; name: string; start: string; end: string };

export const BRAND = { start: "#7C5CFF", end: "#FF5CA6" } as const;

/** Палитра из 12 градиентных пар, как в Habitly (Theme.swift). */
export const HABIT_PALETTE: readonly HabitColor[] = [
  { id: 0, name: "Коралл", start: "#FF7A59", end: "#FFB259" },
  { id: 1, name: "Бирюза", start: "#38E1C4", end: "#3ABEEB" },
  { id: 2, name: "Орхидея", start: "#9B5CFF", end: "#FF5CA6" },
  { id: 3, name: "Лайм", start: "#A6E13D", end: "#3ED17A" },
  { id: 4, name: "Небо", start: "#5C9BFF", end: "#5CE1FF" },
  { id: 5, name: "Малина", start: "#FF5C7A", end: "#FF9A5C" },
  { id: 6, name: "Янтарь", start: "#FFC65C", end: "#FF8A5C" },
  { id: 7, name: "Индиго", start: "#5C6CFF", end: "#9B5CFF" },
  { id: 8, name: "Изумруд", start: "#2ED17A", end: "#38E1C4" },
  { id: 9, name: "Роза", start: "#FF5CD1", end: "#FF5C7A" },
  { id: 10, name: "Океан", start: "#3ABEEB", end: "#5C6CFF" },
  { id: 11, name: "Лаванда", start: "#B25CFF", end: "#5C9BFF" },
];

const DEFAULT_COLOR = HABIT_PALETTE[2];

/**
 * Пара цветов для привычки. В базе хранится одна строка: стартовый цвет палитры (#RRGGBB) даёт точную пару;
 * любой другой цвет (старые привычки) подбирается к ближайшему по цвету элементу палитры.
 */
export function habitColorFor(stored: string | null | undefined): HabitColor {
  if (!stored) return DEFAULT_COLOR;
  const hex = stored.trim().toLowerCase();
  const exact = HABIT_PALETTE.find((c) => c.start.toLowerCase() === hex);
  if (exact) return exact;
  const rgb = parseHex(hex);
  if (!rgb) return DEFAULT_COLOR;
  let best = DEFAULT_COLOR;
  let bestDistance = Infinity;
  for (const color of HABIT_PALETTE) {
    const target = parseHex(color.start) as [number, number, number];
    const distance = (rgb[0] - target[0]) ** 2 + (rgb[1] - target[1]) ** 2 + (rgb[2] - target[2]) ** 2;
    if (distance < bestDistance) {
      best = color;
      bestDistance = distance;
    }
  }
  return best;
}

function parseHex(value: string): [number, number, number] | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(value);
  if (!match) return null;
  const n = parseInt(match[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// ---------- Очки и уровни (GamificationService.swift) ----------

export const XP_PER_COMPLETION = 10;

const LEVELS: readonly { threshold: number; title: string }[] = [
  { threshold: 0, title: "Новичок" },
  { threshold: 100, title: "Ученик" },
  { threshold: 250, title: "Практик" },
  { threshold: 450, title: "Настойчивый" },
  { threshold: 700, title: "Уверенный" },
  { threshold: 1000, title: "Мастер привычек" },
  { threshold: 1400, title: "Эксперт" },
  { threshold: 1900, title: "Чемпион" },
  { threshold: 2500, title: "Легенда" },
  { threshold: 3200, title: "Гуру дисциплины" },
];

export type LevelInfo = {
  level: number;
  title: string;
  floorXP: number;
  ceilingXP: number | null;
  currentXP: number;
  progress: number;
};

export function levelInfo(xp: number): LevelInfo {
  const safe = Math.max(0, Math.floor(xp));
  let index = 0;
  LEVELS.forEach((entry, i) => {
    if (safe >= entry.threshold) index = i;
  });
  const floor = LEVELS[index];
  const ceiling = LEVELS[index + 1] ?? null;
  const span = ceiling ? ceiling.threshold - floor.threshold : 0;
  const progress = ceiling && span > 0 ? Math.min(Math.max((safe - floor.threshold) / span, 0), 1) : 1;
  return {
    level: index + 1,
    title: floor.title,
    floorXP: floor.threshold,
    ceilingXP: ceiling ? ceiling.threshold : null,
    currentXP: safe,
    progress,
  };
}

export function xpFromCompletions(completions: number): number {
  return Math.max(0, completions) * XP_PER_COMPLETION;
}

// ---------- Тексты экрана «Сегодня» (TodayView.swift) ----------

export function greeting(hour: number, name?: string | null): string {
  let base: string;
  if (hour >= 5 && hour < 12) base = "Доброе утро";
  else if (hour >= 12 && hour < 17) base = "Добрый день";
  else if (hour >= 17 && hour < 23) base = "Добрый вечер";
  else base = "Доброй ночи";
  const clean = name?.trim();
  return clean ? `${base}, ${clean}!` : `${base}!`;
}

export function progressHeadline(fraction: number): string {
  if (fraction >= 1) return "Идеальный день! 🎉";
  if (fraction >= 0.5) return "Больше половины позади";
  if (fraction > 0) return "Хорошее начало";
  return "Пора начинать";
}

const MONTHS = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
];
const WEEKDAYS = ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"];

/** «12 октября понедельник» (шаблон «d MMMM EEEE», первая буква заглавная — как в Habitly). */
export function dateText(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return `${d} ${MONTHS[m - 1]} ${WEEKDAYS[date.getUTCDay()]}`;
}

// ---------- Лента недели ----------

export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

/** Семь дней недели, содержащей `today`; неделя начинается с понедельника. */
export function weekDays(today: string): string[] {
  const [y, m, d] = today.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const offset = weekday === 0 ? 6 : weekday - 1;
  const monday = addDaysISO(today, -offset);
  return Array.from({ length: 7 }, (_, i) => addDaysISO(monday, i));
}

// ---------- Достижения (Achievement.swift) ----------

export type AchievementKind =
  | "firstWeek"
  | "streak30"
  | "streak100"
  | "completions100"
  | "earlyBird"
  | "nightOwl"
  | "perfectWeek"
  | "levelFive";

export const ACHIEVEMENTS: readonly { kind: AchievementKind; title: string; subtitle: string; icon: string }[] = [
  { kind: "firstWeek", title: "Первая неделя", subtitle: "7 дней подряд хотя бы с одной привычкой", icon: "🏁" },
  { kind: "streak30", title: "Стрик 30 дней", subtitle: "Держите стрик 30 дней", icon: "🔥" },
  { kind: "streak100", title: "Стрик 100 дней", subtitle: "Держите стрик 100 дней", icon: "🌋" },
  { kind: "completions100", title: "100 выполнений", subtitle: "Выполните привычки 100 раз", icon: "✅" },
  { kind: "earlyBird", title: "Ранняя пташка", subtitle: "10 привычек выполнены до 8 утра", icon: "🌅" },
  { kind: "nightOwl", title: "Полуночник", subtitle: "10 привычек выполнены после 22:00", icon: "🌙" },
  { kind: "perfectWeek", title: "Идеальная неделя", subtitle: "Все привычки за 7 дней подряд", icon: "⭐" },
  { kind: "levelFive", title: "5 уровень", subtitle: "Достигните 5 уровня", icon: "👑" },
];

export type AchievementHabit = { id: string; weekdays: number[] };
export type AchievementLog = { habit_id: string; log_date: string; completed_at: string };

/** Длина серии подряд идущих дней, заканчивающейся сегодня (или вчера, если сегодня ещё не отмечено). */
export function currentStreak(done: ReadonlySet<string>, today: string): number {
  let cursor = done.has(today) ? today : addDaysISO(today, -1);
  let streak = 0;
  while (done.has(cursor)) {
    streak += 1;
    cursor = addDaysISO(cursor, -1);
  }
  return streak;
}

function localHour(iso: string): number | null {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.getHours();
}

/** Какие достижения заработаны по текущему журналу. Только чтение данных, без записи. */
export function earnedAchievements(
  habits: readonly AchievementHabit[],
  logs: readonly AchievementLog[],
  today: string,
): Set<AchievementKind> {
  const earned = new Set<AchievementKind>();
  const total = logs.length;
  const byHabit = new Map<string, Set<string>>();
  const anyDay = new Set<string>();
  let early = 0;
  let night = 0;
  for (const log of logs) {
    const set = byHabit.get(log.habit_id) ?? new Set<string>();
    set.add(log.log_date);
    byHabit.set(log.habit_id, set);
    anyDay.add(log.log_date);
    const hour = localHour(log.completed_at);
    if (hour !== null && hour < 8) early += 1;
    if (hour !== null && hour >= 22) night += 1;
  }

  if (currentStreak(anyDay, today) >= 7) earned.add("firstWeek");
  const best = Math.max(0, ...habits.map((h) => currentStreak(byHabit.get(h.id) ?? new Set(), today)));
  if (best >= 30) earned.add("streak30");
  if (best >= 100) earned.add("streak100");
  if (total >= 100) earned.add("completions100");
  if (early >= 10) earned.add("earlyBird");
  if (night >= 10) earned.add("nightOwl");
  if (levelInfo(xpFromCompletions(total)).level >= 5) earned.add("levelFive");

  // Идеальная неделя: 7 последних дней подряд, в каждый выполнены все привычки, запланированные на этот день
  if (habits.length > 0) {
    let perfect = true;
    for (let i = 0; i < 7 && perfect; i += 1) {
      const day = addDaysISO(today, -i);
      const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
      const scheduled = habits.filter((h) => h.weekdays.includes(weekday));
      if (scheduled.length === 0 || !scheduled.every((h) => byHabit.get(h.id)?.has(day))) perfect = false;
    }
    if (perfect) earned.add("perfectWeek");
  }
  return earned;
}
