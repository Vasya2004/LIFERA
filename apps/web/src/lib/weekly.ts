// Итоги недели: чистые расчёты над уже загруженными строками. Деньги и архив сюда не попадают.
// Ничего не выдумывает: если данных мало, поле остаётся пустым (null), а фраза говорит «мало данных».

import { dailySeries, type MetricRow } from "./health-scores";
import { currentStreak } from "./habitly";
import { labelOf, WORKOUT_KINDS } from "./health-catalog";

export type WeekBounds = {
  /** Понедельник. */
  from: string;
  /** Воскресенье. */
  to: string;
  isCurrent: boolean;
  /** Сколько дней недели уже прошло (с учётом сегодняшнего), 1–7. */
  elapsedDays: number;
};

function addDays(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Понедельник недели, в которую входит день. */
export function weekStartISO(iso: string): string {
  const weekday = new Date(`${iso}T00:00:00Z`).getUTCDay(); // 0 — воскресенье
  return addDays(iso, -((weekday + 6) % 7));
}

/** Неделя со сдвигом: 0 — текущая, −1 — прошлая и так далее. */
export function weekBounds(today: string, offset: number): WeekBounds {
  const from = addDays(weekStartISO(today), offset * 7);
  const to = addDays(from, 6);
  const isCurrent = today >= from && today <= to;
  const elapsed = isCurrent ? Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1 : today > to ? 7 : 0;
  return { from, to, isCurrent, elapsedDays: elapsed };
}

/** «7–13 октября» или «30 сентября – 6 октября». */
export function weekLabel(from: string, to: string): string {
  const day = (iso: string, withMonth: boolean) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString("ru-RU", { day: "numeric", ...(withMonth ? { month: "long" as const } : {}), timeZone: "UTC" });
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  return sameMonth ? `${day(from, false)}–${day(to, true)}` : `${day(from, true)} – ${day(to, true)}`;
}

/** Какую неделю показывать плиткой на главной: со вторника по среду плитки нет. */
export function tileWeekOffset(today: string): number | null {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  if (weekday === 1) return -1; // понедельник: итоги прошедшей недели
  if (weekday === 0 || weekday >= 4) return 0; // четверг–воскресенье: неделя идёт
  return null;
}

export type ReviewInput = {
  today: string;
  offset: number;
  metrics: readonly MetricRow[];
  workouts: readonly { performed_on: string; duration_min: number | null; kind?: string | null; title?: string | null }[];
  habits: readonly { id: string; title: string; weekdays: number[] }[];
  logs: readonly { habit_id: string; log_date: string }[];
  skills: readonly { id: string; title: string }[];
  sessions: readonly { skill_id: string; practiced_on: string; minutes: number }[];
  steps: readonly { done_on: string | null }[];
  achievements: readonly { title: string; achieved_on: string }[];
};

export type WeeklyReview = {
  bounds: WeekBounds;
  /** Семь дней недели, понедельник первым. */
  days: string[];
  sleepDaily: (number | null)[];
  stepsDaily: (number | null)[];
  sleepHours: { value: number | null; previous: number | null };
  steps: { value: number | null; previous: number | null };
  workouts: { count: number; previousCount: number; minutes: number; kinds: string[] };
  habits: { done: number; planned: number; percent: number | null; previousPercent: number | null; bestStreak: { title: string; days: number } | null };
  goals: { stepsDone: number };
  skills: { minutes: number; previousMinutes: number; top: { title: string; minutes: number } | null };
  achievements: { title: string; date: string }[];
  headline: { title: string; detail: string; weak: string | null };
  hasData: boolean;
};

const inRange = (day: string | null | undefined, from: string, to: string) => typeof day === "string" && day >= from && day <= to;

function averageOver(series: Map<string, number>, from: string, to: string, minDays: number): number | null {
  const values = [...series].filter(([day]) => inRange(day, from, to)).map(([, value]) => value);
  return values.length < minDays ? null : values.reduce((sum, v) => sum + v, 0) / values.length;
}

function habitCompletion(input: ReviewInput, from: string, to: string): { done: number; planned: number } {
  const last = to < input.today ? to : input.today;
  let planned = 0;
  let done = 0;
  for (let day = from; day <= last; day = addDays(day, 1)) {
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
    const scheduled = input.habits.filter((h) => h.weekdays.includes(weekday));
    planned += scheduled.length;
    const ids = new Set(scheduled.map((h) => h.id));
    done += new Set(input.logs.filter((l) => l.log_date === day && ids.has(l.habit_id)).map((l) => l.habit_id)).size;
  }
  return { done, planned };
}

type Change = { good: boolean; size: number; positive: string; negative: string };

export function buildWeeklyReview(input: ReviewInput): WeeklyReview {
  const bounds = weekBounds(input.today, input.offset);
  const prev = { from: addDays(bounds.from, -7), to: addDays(bounds.to, -7) };

  const sleep = dailySeries([...input.metrics], "sleep_hours");
  const stepSeries = dailySeries([...input.metrics], "steps");
  const sleepHours = { value: averageOver(sleep, bounds.from, bounds.to, 3), previous: averageOver(sleep, prev.from, prev.to, 3) };
  const steps = { value: averageOver(stepSeries, bounds.from, bounds.to, 3), previous: averageOver(stepSeries, prev.from, prev.to, 3) };

  const weekWorkouts = input.workouts.filter((w) => inRange(w.performed_on, bounds.from, bounds.to));
  const prevWorkouts = input.workouts.filter((w) => inRange(w.performed_on, prev.from, prev.to));
  const kinds = [...new Set(weekWorkouts.map((w) => (w.kind ? labelOf(WORKOUT_KINDS, w.kind).toLowerCase() : w.title ?? "")).filter(Boolean))];
  const workouts = {
    count: weekWorkouts.length,
    previousCount: prevWorkouts.length,
    minutes: weekWorkouts.reduce((sum, w) => sum + (w.duration_min ?? 0), 0),
    kinds,
  };

  const now = habitCompletion(input, bounds.from, bounds.to);
  const before = habitCompletion(input, prev.from, prev.to);
  const pct = (c: { done: number; planned: number }) => (c.planned === 0 ? null : Math.round((c.done / c.planned) * 100));
  const lastDay = bounds.to < input.today ? bounds.to : input.today;
  const best = input.habits
    .map((h) => ({ title: h.title, days: currentStreak(new Set(input.logs.filter((l) => l.habit_id === h.id).map((l) => l.log_date)), lastDay) }))
    .filter((h) => h.days > 0)
    .sort((a, b) => b.days - a.days)[0];
  const habits = { ...now, percent: pct(now), previousPercent: pct(before), bestStreak: best ?? null };

  const weekSessions = input.sessions.filter((s) => inRange(s.practiced_on, bounds.from, bounds.to));
  const minutesBySkill = new Map<string, number>();
  for (const s of weekSessions) minutesBySkill.set(s.skill_id, (minutesBySkill.get(s.skill_id) ?? 0) + s.minutes);
  const topEntry = [...minutesBySkill].sort((a, b) => b[1] - a[1])[0];
  const topSkill = topEntry ? { title: input.skills.find((s) => s.id === topEntry[0])?.title ?? "Навык", minutes: topEntry[1] } : null;
  const skills = {
    minutes: weekSessions.reduce((sum, s) => sum + s.minutes, 0),
    previousMinutes: input.sessions.filter((s) => inRange(s.practiced_on, prev.from, prev.to)).reduce((sum, s) => sum + s.minutes, 0),
    top: topSkill,
  };

  const goals = { stepsDone: input.steps.filter((s) => inRange(s.done_on, bounds.from, bounds.to)).length };
  const achievements = input.achievements.filter((a) => inRange(a.achieved_on, bounds.from, bounds.to)).map((a) => ({ title: a.title, date: a.achieved_on }));

  const hasData =
    sleepHours.value !== null || steps.value !== null || workouts.count > 0 || habits.planned > 0 && habits.done > 0 || skills.minutes > 0 || goals.stepsDone > 0 || achievements.length > 0;

  const changes: Change[] = [];
  if (sleepHours.value !== null && sleepHours.previous !== null) {
    const minutes = Math.round((sleepHours.value - sleepHours.previous) * 60);
    if (Math.abs(minutes) >= 15) changes.push({ good: minutes > 0, size: Math.abs(minutes) / 60, positive: `сон на ${Math.abs(minutes)} мин дольше обычного`, negative: `сон на ${Math.abs(minutes)} мин короче обычного` });
  }
  if (steps.value !== null && steps.previous !== null && steps.previous > 0) {
    const change = Math.round(((steps.value - steps.previous) / steps.previous) * 100);
    if (Math.abs(change) >= 10) changes.push({ good: change > 0, size: Math.abs(change) / 10, positive: `шаги выросли на ${change}%`, negative: `шаги просели на ${Math.abs(change)}%` });
  }
  if (habits.percent !== null && habits.previousPercent !== null) {
    const diff = habits.percent - habits.previousPercent;
    // Рост с очень низкой базы хорошей новостью не считаем: 11% после нуля это ещё не успех
    const improved = diff >= 5 && habits.percent >= 50;
    const declined = diff <= -5;
    if (improved || declined) changes.push({ good: improved, size: Math.abs(diff) / 5, positive: `привычки ${habits.percent}%`, negative: `привычки просели до ${habits.percent}%` });
  }
  // Незаконченную неделю по числу тренировок и минутам практики с прошлой не сравниваем: это нечестно
  if (!bounds.isCurrent && workouts.count !== workouts.previousCount) {
    const diff = workouts.count - workouts.previousCount;
    changes.push({ good: diff > 0, size: Math.abs(diff), positive: `тренировок больше: ${workouts.count}`, negative: workouts.count === 0 ? "тренировок не было" : `тренировок меньше: ${workouts.count}` });
  }
  if (!bounds.isCurrent && skills.previousMinutes > 0 && skills.minutes > 0) {
    const diff = skills.minutes - skills.previousMinutes;
    if (Math.abs(diff) >= 30 && Math.abs(diff) / skills.previousMinutes >= 0.2) {
      changes.push({ good: diff > 0, size: Math.abs(diff) / 30, positive: "практика навыков выросла", negative: "практики навыков меньше" });
    }
  }
  const positives = changes.filter((c) => c.good).sort((a, b) => b.size - a.size);
  const negatives = changes.filter((c) => !c.good).sort((a, b) => b.size - a.size);

  const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
  let title: string;
  if (!hasData) title = "Мало данных за эту неделю";
  else if (changes.length === 0) title = bounds.isCurrent ? "Неделя идёт" : "Спокойная неделя";
  else if (positives.length > negatives.length) title = "Хорошая неделя";
  else if (negatives.length > positives.length) title = "Неделя послабее";
  else title = "Неделя с переменами";
  const detail = positives.length > 0 ? `${capitalize(positives.slice(0, 2).map((c) => c.positive).join(", "))}.` : "";
  const weak = negatives.length > 0 ? `Слабее: ${negatives[0].negative}.` : null;

  const days = Array.from({ length: 7 }, (_, i) => addDays(bounds.from, i));
  const sleepDaily = days.map((d) => sleep.get(d) ?? null);
  const stepsDaily = days.map((d) => stepSeries.get(d) ?? null);

  return { bounds, days, sleepDaily, stepsDaily, sleepHours, steps, workouts, habits, goals, skills, achievements, headline: { title, detail, weak }, hasData };
}
