// Блок «Сегодня» на «Главной»: чистые функции, данные приходят строками таблиц.

import { goalProgress, isOverdue } from "./goals-progress";
import { dailySeries, type MetricRow } from "./health-scores";

export type HabitRow = { id: string; weekdays: number[] };
export type GoalLite = {
  id: string;
  title: string;
  status: string;
  target_date: string | null;
  start_value: number | null;
  current_value: number | null;
  target_value: number | null;
};
export type StepLite = { goal_id: string; done_on: string | null };
export type AchievementLite = { id: string; title: string; achieved_on: string };

/** Сколько привычек запланировано на сегодня и сколько из них выполнено. */
export function habitsToday(
  habits: readonly HabitRow[],
  doneHabitIds: readonly string[],
  today: string,
): { done: number; total: number } {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const scheduled = habits.filter((habit) => habit.weekdays.includes(weekday));
  const done = new Set(doneHabitIds);
  return { total: scheduled.length, done: scheduled.filter((habit) => done.has(habit.id)).length };
}

export type NearestGoal = { id: string; title: string; percent: number; overdue: boolean; targetDate: string | null };

/**
 * Ближайшая цель: среди идущих сначала с ближайшим сроком, цели без срока после них;
 * при равных сроках — та, что дальше продвинулась.
 */
export function nearestGoal(goals: readonly GoalLite[], steps: readonly StepLite[], today: string): NearestGoal | null {
  const candidates = goals
    .filter((goal) => goal.status === "active")
    .map((goal) => ({
      goal,
      progress: goalProgress(goal, steps.filter((step) => step.goal_id === goal.id)),
    }));
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    const da = a.goal.target_date ?? "9999-12-31";
    const db = b.goal.target_date ?? "9999-12-31";
    return da.localeCompare(db) || b.progress.percent - a.progress.percent;
  });
  const first = candidates[0];
  return {
    id: first.goal.id,
    title: first.goal.title,
    percent: first.progress.percent,
    overdue: isOverdue(first.goal, today),
    targetDate: first.goal.target_date,
  };
}

/** Самое свежее достижение (по дате, при равенстве — любое из них, но стабильно по id). */
export function latestAchievement(achievements: readonly AchievementLite[]): AchievementLite | null {
  if (achievements.length === 0) return null;
  return [...achievements].sort((a, b) => b.achieved_on.localeCompare(a.achieved_on) || a.id.localeCompare(b.id))[0];
}

export type LatestMetric = { value: number; day: string; ageDays: number };

/** Последнее записанное значение показателя и сколько дней назад оно записано (0 — сегодня). */
export function latestMetric(metrics: readonly MetricRow[], metric: string, today: string): LatestMetric | null {
  const series = dailySeries([...metrics], metric);
  if (series.size === 0) return null;
  const day = [...series.keys()].sort().at(-1) as string;
  const ageDays = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`)) / 86400000);
  return { value: series.get(day) as number, day, ageDays: Math.max(0, ageDays) };
}

/** Подпись давности записи: «сегодня», «вчера», «3 дн. назад». */
export function ageLabel(ageDays: number): string {
  if (ageDays <= 0) return "сегодня";
  if (ageDays === 1) return "вчера";
  return `${ageDays} дн. назад`;
}

export type SeriesPoint = { day: string; value: number | null };

/** Ряд показателя за последние days дней, заканчивая сегодняшним; нет записи — null. */
export function recentSeries(metrics: readonly MetricRow[], metric: string, today: string, days: number): SeriesPoint[] {
  const series = dailySeries([...metrics], metric);
  return Array.from({ length: days }, (_, i) => {
    const day = new Date(Date.parse(`${today}T00:00:00Z`) - (days - 1 - i) * 86400000).toISOString().slice(0, 10);
    return { day, value: series.get(day) ?? null };
  });
}

/** Минуты практики навыков по дням за последние days дней (нет занятий — 0). */
export function practiceSeries(sessions: readonly { practiced_on: string; minutes: number }[], today: string, days: number): SeriesPoint[] {
  const byDay = new Map<string, number>();
  for (const s of sessions) byDay.set(s.practiced_on, (byDay.get(s.practiced_on) ?? 0) + s.minutes);
  return Array.from({ length: days }, (_, i) => {
    const day = new Date(Date.parse(`${today}T00:00:00Z`) - (days - 1 - i) * 86400000).toISOString().slice(0, 10);
    return { day, value: byDay.get(day) ?? 0 };
  });
}

/** Первая буква дня недели по-русски для подписи под столбиком. */
export function weekdayLetter(day: string): string {
  return ["В", "П", "В", "С", "Ч", "П", "С"][new Date(`${day}T00:00:00Z`).getUTCDay()];
}
