import { addDaysISO } from "@/lib/habitly";

export type HabitStatsInput = {
  createdAt: string;
  weekdays: readonly number[];
  completedDates: ReadonlySet<string>;
  today: string;
};

export type HabitStats = {
  currentStreak: number;
  bestStreak: number;
  totalCompletions: number;
  completionRate: number;
};

export function weekdayOfISO(iso: string): number {
  return new Date(`${iso}T00:00:00Z`).getUTCDay();
}

export function isScheduledISO(iso: string, weekdays: readonly number[], createdAt: string): boolean {
  return iso >= createdAt.slice(0, 10) && weekdays.includes(weekdayOfISO(iso));
}

export function periodStartISO(period: "week" | "month" | "all", today: string, createdAt: string): string {
  if (period === "week") return addDaysISO(today, -6);
  if (period === "month") return addDaysISO(today, -29);
  return createdAt.slice(0, 10);
}

export function completionRate(
  input: HabitStatsInput,
  start = input.createdAt.slice(0, 10),
  end = input.today,
): number {
  const first = start > input.createdAt.slice(0, 10) ? start : input.createdAt.slice(0, 10);
  if (first > end) return 0;

  let scheduled = 0;
  let completed = 0;
  for (let day = first; day <= end; day = addDaysISO(day, 1)) {
    if (!isScheduledISO(day, input.weekdays, input.createdAt)) continue;
    scheduled += 1;
    if (input.completedDates.has(day)) completed += 1;
  }
  return scheduled > 0 ? completed / scheduled : 0;
}

export function habitStats(input: HabitStatsInput): HabitStats {
  const createdDay = input.createdAt.slice(0, 10);
  let currentStreak = 0;
  for (let day = input.today; day >= createdDay; day = addDaysISO(day, -1)) {
    if (!isScheduledISO(day, input.weekdays, input.createdAt)) continue;
    if (input.completedDates.has(day)) currentStreak += 1;
    else if (day !== input.today) break;
  }

  let bestStreak = 0;
  let run = 0;
  for (let day = createdDay; day <= input.today; day = addDaysISO(day, 1)) {
    if (!isScheduledISO(day, input.weekdays, input.createdAt)) continue;
    if (input.completedDates.has(day)) {
      run += 1;
      bestStreak = Math.max(bestStreak, run);
    } else if (day !== input.today) {
      run = 0;
    }
  }

  return {
    currentStreak,
    bestStreak,
    totalCompletions: input.completedDates.size,
    completionRate: completionRate(input),
  };
}

export function heatmapDays(today: string, weeks = 20): string[] {
  const weekday = weekdayOfISO(today);
  const daysFromMonday = weekday === 0 ? 6 : weekday - 1;
  const currentMonday = addDaysISO(today, -daysFromMonday);
  const firstMonday = addDaysISO(currentMonday, -(Math.max(1, weeks) - 1) * 7);
  return Array.from({ length: Math.max(1, weeks) * 7 }, (_, index) => addDaysISO(firstMonday, index));
}

export function monthGrid(monthISO: string): Array<string | null> {
  const [year, month] = monthISO.split("-").map(Number);
  const first = `${year.toString().padStart(4, "0")}-${month.toString().padStart(2, "0")}-01`;
  const firstWeekday = weekdayOfISO(first);
  const leading = firstWeekday === 0 ? 6 : firstWeekday - 1;
  const dayCount = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: dayCount }, (_, index) => `${year.toString().padStart(4, "0")}-${month.toString().padStart(2, "0")}-${(index + 1).toString().padStart(2, "0")}`),
  ];
}
