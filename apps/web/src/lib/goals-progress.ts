export type GoalLike = {
  status: string;
  start_value: number | null;
  current_value: number | null;
  target_value: number | null;
};

export type Progress = { percent: number; basis: "done" | "number" | "steps" | "none" };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/**
 * Прогресс цели в процентах. Достигнутая цель — всегда 100.
 * Если задано число (начало и цель), прогресс считается по нему, в любую сторону (78 → 72 тоже работает);
 * иначе по этапам; без числа и без этапов прогресса нет.
 */
export function goalProgress(goal: GoalLike, steps: { done_on: string | null }[]): Progress {
  if (goal.status === "achieved") return { percent: 100, basis: "done" };

  if (goal.target_value !== null && goal.start_value !== null) {
    const current = goal.current_value ?? goal.start_value;
    const span = goal.target_value - goal.start_value;
    if (span === 0) return { percent: current === goal.target_value ? 100 : 0, basis: "number" };
    const ratio = (current - goal.start_value) / span;
    return { percent: Math.round(clamp(ratio, 0, 1) * 100), basis: "number" };
  }

  if (steps.length > 0) {
    const done = steps.filter((step) => step.done_on !== null).length;
    return { percent: Math.round((done / steps.length) * 100), basis: "steps" };
  }

  return { percent: 0, basis: "none" };
}

export function isOverdue(goal: { status: string; target_date: string | null }, today: string): boolean {
  return goal.status === "active" && goal.target_date !== null && goal.target_date < today;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 }).format(value);
}
