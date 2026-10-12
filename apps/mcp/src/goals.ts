// Расчёт прогресса цели. Совпадает с apps/web/src/lib/goals-progress.ts: при изменении правьте оба.

export type GoalLike = {
  status: string;
  start_value: number | null;
  current_value: number | null;
  target_value: number | null;
};

export type Progress = { percent: number; basis: "done" | "number" | "steps" | "none" };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function goalProgress(goal: GoalLike, steps: { done_on: string | null }[]): Progress {
  if (goal.status === "achieved") return { percent: 100, basis: "done" };

  if (goal.target_value !== null && goal.start_value !== null) {
    const current = goal.current_value ?? goal.start_value;
    const span = goal.target_value - goal.start_value;
    if (span === 0) return { percent: current === goal.target_value ? 100 : 0, basis: "number" };
    return { percent: Math.round(clamp((current - goal.start_value) / span, 0, 1) * 100), basis: "number" };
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

/**
 * Проверка числовой части цели после правки. Возвращает текст ошибки или null.
 * Правило базы: число цели возможно только вместе с начальным значением.
 */
export function checkNumbers(goal: { start_value: number | null; target_value: number | null }): string | null {
  if (goal.target_value !== null && goal.start_value === null) {
    return "Для числовой цели нужны и начальное значение (start_value), и целевое (target_value)";
  }
  return null;
}
