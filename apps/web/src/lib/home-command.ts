import { goalProgress, isOverdue } from "./goals-progress";
import type { GoalLite, HabitRow, StepLite } from "./home";

export function dailyQuests<T extends HabitRow>(habits: readonly T[], doneIds: readonly string[], today: string) {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const completed = new Set(doneIds);
  return habits.filter((habit) => habit.weekdays.includes(weekday))
    .map((habit) => ({ ...habit, completed: completed.has(habit.id) }))
    .sort((a, b) => Number(a.completed) - Number(b.completed));
}

export function goalFocus(goals: readonly GoalLite[], steps: readonly (StepLite & { title: string; sort_order: number })[], today: string) {
  return goals.filter((goal) => goal.status === "active").map((goal) => {
    const related = steps.filter((step) => step.goal_id === goal.id);
    return {
      ...goal,
      ...goalProgress(goal, related),
      overdue: isOverdue(goal, today),
      next: related.filter((step) => !step.done_on).sort((a, b) => a.sort_order - b.sort_order)[0]?.title ?? null,
    };
  }).sort((a, b) => (a.target_date ?? "9999-12-31").localeCompare(b.target_date ?? "9999-12-31") || b.percent - a.percent);
}

type WhoopRecord = {
  kind: string;
  occurred_at: string;
  payload: { nap?: boolean; score_state?: string; score?: Record<string, unknown> };
};

export function whoopMetric(records: readonly WhoopRecord[], kind: string, field: string, max: number) {
  const candidates = records.filter((row) => row.kind === kind && !row.payload.nap &&
    (!row.payload.score_state || row.payload.score_state === "SCORED"))
    .sort((a, b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at));
  for (const row of candidates) {
    const value = row.payload.score?.[field];
    if (typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= max && Number.isFinite(Date.parse(row.occurred_at))) {
      return { value, date: row.occurred_at };
    }
  }
  return null;
}
