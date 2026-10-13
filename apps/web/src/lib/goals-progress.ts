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

export type GoalSummaryInput = GoalLike & { id: string; title: string; target_date: string | null };

export type GoalsSummary = {
  /** Сколько целей идёт. */
  active: number;
  /** Средний прогресс идущих целей, где он считается (цели без числа и этапов не участвуют). null, если считать нечего. */
  averagePercent: number | null;
  /** Ближайший срок среди идущих целей, которые ещё не просрочены. */
  nearest: { title: string; date: string; daysLeft: number } | null;
};

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** Сводка по идущим целям для боковой карточки страницы «Цели». */
export function goalsSummary(
  goals: readonly GoalSummaryInput[],
  steps: readonly { goal_id: string; done_on: string | null }[],
  today: string,
): GoalsSummary {
  const active = goals.filter((goal) => goal.status === "active");
  const percents = active
    .map((goal) => goalProgress(goal, steps.filter((step) => step.goal_id === goal.id)))
    .filter((progress) => progress.basis !== "none")
    .map((progress) => progress.percent);
  const averagePercent = percents.length === 0 ? null : Math.round(percents.reduce((sum, p) => sum + p, 0) / percents.length);

  const upcoming = active
    .filter((goal): goal is GoalSummaryInput & { target_date: string } => goal.target_date !== null && goal.target_date >= today)
    .sort((a, b) => a.target_date.localeCompare(b.target_date))[0];

  return {
    active: active.length,
    averagePercent,
    nearest: upcoming ? { title: upcoming.title, date: upcoming.target_date, daysLeft: daysBetween(today, upcoming.target_date) } : null,
  };
}
