// Статистика привычек: чистые расчёты над уже загруженными строками (идея из iOS-приложения Habitly).
// Учитывает расписание привычки и дату её создания; ничего не выдумывает при нехватке данных.

import { addDaysISO } from "./habitly";

export type StatsHabit = { id: string; title: string; weekdays: number[]; created_at: string; is_archived?: boolean };
export type StatsLog = { habit_id: string; log_date: string };

export type Period = "week" | "month" | "year";
export const PERIOD_DAYS: Record<Period, number> = { week: 7, month: 30, year: 365 };
export const PERIOD_LABELS: Record<Period, string> = { week: "Неделя", month: "Месяц", year: "Год" };

function weekdayOf(iso: string): number {
  return new Date(`${iso}T00:00:00Z`).getUTCDay();
}

/** Дата создания привычки как день (по UTC-началу строки, достаточно для расписания). */
function createdDay(habit: StatsHabit): string {
  return habit.created_at.slice(0, 10);
}

/** Привычка запланирована на день: подходит день недели и привычка уже существовала. */
export function isScheduled(habit: StatsHabit, day: string): boolean {
  return habit.weekdays.includes(weekdayOf(day)) && createdDay(habit) <= day;
}

export function doneSet(logs: readonly StatsLog[]): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const log of logs) {
    let set = map.get(log.habit_id);
    if (!set) map.set(log.habit_id, (set = new Set()));
    set.add(log.log_date);
  }
  return map;
}

export type DayStat = { date: string; scheduled: number; done: number; rate: number | null };

/** Один день: сколько привычек было запланировано и сколько выполнено. Незапланированное выполнение не считается. */
export function dayStat(habits: readonly StatsHabit[], done: Map<string, Set<string>>, day: string): DayStat {
  let scheduled = 0;
  let completed = 0;
  for (const habit of habits) {
    if (!isScheduled(habit, day)) continue;
    scheduled += 1;
    if (done.get(habit.id)?.has(day)) completed += 1;
  }
  return { date: day, scheduled, done: completed, rate: scheduled === 0 ? null : completed / scheduled };
}

/** Дни от `from` до `to` включительно. */
export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let day = from; day <= to; day = addDaysISO(day, 1)) out.push(day);
  return out;
}

export type PeriodSummary = {
  days: DayStat[];
  scheduled: number;
  done: number;
  /** Доля выполненного, 0–1; null, если ничего не планировалось. */
  rate: number | null;
  /** Дни, когда выполнено всё запланированное. */
  perfectDays: number;
  /** Дни, на которые что-то планировалось. */
  activeDays: number;
};

export function summarize(habits: readonly StatsHabit[], logs: readonly StatsLog[], from: string, to: string): PeriodSummary {
  const done = doneSet(logs);
  const days = daysBetween(from, to).map((day) => dayStat(habits, done, day));
  const scheduled = days.reduce((sum, d) => sum + d.scheduled, 0);
  const completed = days.reduce((sum, d) => sum + d.done, 0);
  const withPlan = days.filter((d) => d.scheduled > 0);
  return {
    days,
    scheduled,
    done: completed,
    rate: scheduled === 0 ? null : completed / scheduled,
    perfectDays: withPlan.filter((d) => d.done === d.scheduled).length,
    activeDays: withPlan.length,
  };
}

/** Границы периода, заканчивающегося сегодня, и предыдущего такой же длины. */
export function periodRanges(today: string, period: Period) {
  const length = PERIOD_DAYS[period];
  const from = addDaysISO(today, -(length - 1));
  return { from, to: today, prevFrom: addDaysISO(from, -length), prevTo: addDaysISO(from, -1) };
}

/** Серия по расписанию: невыполненный день до сегодня обрывает серию, не запланированные дни пропускаются. */
export function scheduleStreaks(habit: StatsHabit, done: ReadonlySet<string>, today: string): { current: number; best: number } {
  const start = createdDay(habit) < addDaysISO(today, -400) ? addDaysISO(today, -400) : createdDay(habit);
  let current = 0;
  let best = 0;
  let run = 0;
  for (let day = start; day <= today; day = addDaysISO(day, 1)) {
    if (!isScheduled(habit, day)) continue;
    if (done.has(day)) {
      run += 1;
      if (run > best) best = run;
    } else if (day === today) {
      // сегодня ещё можно успеть: серия не обрывается и не растёт
    } else {
      run = 0;
    }
  }
  current = run;
  return { current, best };
}

export type HabitRow = { id: string; title: string; scheduled: number; done: number; rate: number | null; current: number; best: number };

export function habitRows(habits: readonly StatsHabit[], logs: readonly StatsLog[], from: string, to: string): HabitRow[] {
  const done = doneSet(logs);
  return habits.map((habit) => {
    let scheduled = 0;
    let completed = 0;
    const set = done.get(habit.id) ?? new Set<string>();
    for (const day of daysBetween(from, to)) {
      if (!isScheduled(habit, day)) continue;
      scheduled += 1;
      if (set.has(day)) completed += 1;
    }
    const streaks = scheduleStreaks(habit, set, to);
    return { id: habit.id, title: habit.title, scheduled, done: completed, rate: scheduled === 0 ? null : completed / scheduled, ...streaks };
  });
}

/** Средняя доля выполнения по дням недели. Индекс 0 — понедельник … 6 — воскресенье. */
export function weekdayRates(days: readonly DayStat[]): { rate: number | null; samples: number }[] {
  const sums = Array.from({ length: 7 }, () => ({ total: 0, samples: 0 }));
  for (const d of days) {
    if (d.rate === null) continue;
    const idx = (weekdayOf(d.date) + 6) % 7;
    sums[idx].total += d.rate;
    sums[idx].samples += 1;
  }
  return sums.map((s) => ({ rate: s.samples === 0 ? null : s.total / s.samples, samples: s.samples }));
}

/** Значения для графика динамики: для года — по неделям, иначе по дням. */
export function trendSeries(days: readonly DayStat[], period: Period): (number | null)[] {
  if (period !== "year") return days.map((d) => d.rate);
  const out: (number | null)[] = [];
  for (let i = 0; i < days.length; i += 7) {
    const chunk = days.slice(i, i + 7);
    const scheduled = chunk.reduce((s, d) => s + d.scheduled, 0);
    out.push(scheduled === 0 ? null : chunk.reduce((s, d) => s + d.done, 0) / scheduled);
  }
  return out;
}

/** Доли выполнения за последние `weeks` недель, колонками по неделям (пн–вс); дни после сегодня — null. */
export function heatmap(habits: readonly StatsHabit[], logs: readonly StatsLog[], today: string, weeks: number): { date: string; rate: number | null; future: boolean }[][] {
  const done = doneSet(logs);
  const monday = addDaysISO(today, -((weekdayOf(today) + 6) % 7));
  const first = addDaysISO(monday, -(weeks - 1) * 7);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = addDaysISO(first, w * 7 + d);
      const future = date > today;
      return { date, future, rate: future ? null : dayStat(habits, done, date).rate };
    }),
  );
}

const WEEKDAY_NAMES = ["понедельникам", "вторникам", "средам", "четвергам", "пятницам", "субботам", "воскресеньям"];

/** Текстовые выводы только из реальных данных; при малом числе наблюдений ничего не утверждаем. */
export function insights(input: { summary: PeriodSummary; prevRate: number | null; rows: HabitRow[]; weekdays: { rate: number | null; samples: number }[] }): string[] {
  const out: string[] = [];
  const { summary, prevRate, rows, weekdays } = input;
  if (summary.rate !== null && prevRate !== null) {
    const delta = Math.round((summary.rate - prevRate) * 100);
    if (delta >= 5) out.push(`Выполнение выросло на ${delta} п.п. по сравнению с прошлым периодом.`);
    else if (delta <= -5) out.push(`Выполнение снизилось на ${-delta} п.п. по сравнению с прошлым периодом.`);
    else out.push("Выполнение держится на уровне прошлого периода.");
  }
  const enough = weekdays.map((w, i) => ({ ...w, i })).filter((w) => w.rate !== null && w.samples >= 3);
  if (enough.length >= 3) {
    const best = enough.reduce((a, b) => (b.rate! > a.rate! ? b : a));
    const worst = enough.reduce((a, b) => (b.rate! < a.rate! ? b : a));
    if (best.i !== worst.i && best.rate! - worst.rate! >= 0.15) {
      out.push(`Лучше всего получается по ${WEEKDAY_NAMES[best.i]} (${Math.round(best.rate! * 100)}%), хуже по ${WEEKDAY_NAMES[worst.i]} (${Math.round(worst.rate! * 100)}%).`);
    }
  }
  const rated = rows.filter((r) => r.rate !== null && r.scheduled >= 3);
  if (rated.length >= 2) {
    const best = rated.reduce((a, b) => (b.rate! > a.rate! ? b : a));
    const worst = rated.reduce((a, b) => (b.rate! < a.rate! ? b : a));
    if (best.id !== worst.id) {
      out.push(`Увереннее всего: «${best.title}» (${Math.round(best.rate! * 100)}%). Внимания просит «${worst.title}» (${Math.round(worst.rate! * 100)}%).`);
    }
  }
  return out;
}
