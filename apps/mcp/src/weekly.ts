// Итоги недели для ИИ: чистые расчёты над строками из базы. Совпадают по смыслу с apps/web/src/lib/weekly.ts.
// Деньги и архив сюда не попадают никогда; закрытые пользователем блоки пропускаются.

const DAY_MS = 86_400_000;

export function addDays(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Понедельник недели, в которую входит день. */
export function weekStart(iso: string): string {
  const weekday = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return addDays(iso, -((weekday + 6) % 7));
}

export type Bounds = { from: string; to: string; isCurrent: boolean; elapsedDays: number };

/** Неделя со сдвигом: 0 — текущая, −1 — прошлая. */
export function bounds(today: string, offset: number): Bounds {
  const from = addDays(weekStart(today), offset * 7);
  const to = addDays(from, 6);
  const isCurrent = today >= from && today <= to;
  const elapsedDays = isCurrent ? (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS + 1 : today > to ? 7 : 0;
  return { from, to, isCurrent, elapsedDays };
}

const inRange = (day: string | null | undefined, from: string, to: string) => typeof day === "string" && day >= from && day <= to;
const round = (n: number) => Math.round(n * 100) / 100;

export type WeeklyInput = {
  today: string;
  offset: number;
  /** Закрытые от ИИ блоки (health, doit, goals, skills). Их разделы в ответ не попадают. */
  closed: ReadonlySet<string>;
  metrics: readonly { day: string; metric: string; value: number }[];
  workouts: readonly { performed_on: string; duration_min: number | null; kind: string | null }[];
  habits: readonly { id: string; title: string; weekdays: number[] }[];
  logs: readonly { habit_id: string; log_date: string }[];
  skills: readonly { id: string; title: string }[];
  sessions: readonly { skill_id: string; practiced_on: string; minutes: number }[];
  goalSteps: readonly { done_on: string | null }[];
  achievements: readonly { title: string; achieved_on: string }[];
};

function dailyAverage(rows: WeeklyInput["metrics"], metric: string, from: string, to: string, minDays: number): number | null {
  const byDay = new Map<string, number[]>();
  for (const r of rows) if (r.metric === metric && inRange(r.day, from, to)) byDay.set(r.day, [...(byDay.get(r.day) ?? []), Number(r.value)]);
  if (byDay.size < minDays) return null;
  const perDay = [...byDay.values()].map((v) => v.reduce((s, x) => s + x, 0) / v.length);
  return round(perDay.reduce((s, x) => s + x, 0) / perDay.length);
}

function habitShare(input: WeeklyInput, from: string, to: string): { done: number; planned: number } {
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

export function buildWeekly(input: WeeklyInput): Record<string, unknown> {
  const b = bounds(input.today, input.offset);
  const prev = { from: addDays(b.from, -7), to: addDays(b.to, -7) };
  const out: Record<string, unknown> = {
    week: { from: b.from, to: b.to, is_current: b.isCurrent, days_passed: b.elapsedDays },
    previous_week: prev,
  };
  const closedSections: string[] = [];

  if (input.closed.has("health")) closedSections.push("health");
  else {
    const workouts = input.workouts.filter((w) => inRange(w.performed_on, b.from, b.to));
    const prevWorkouts = input.workouts.filter((w) => inRange(w.performed_on, prev.from, prev.to));
    out.health = {
      sleep_hours_per_night: { average: dailyAverage(input.metrics, "sleep_hours", b.from, b.to, 3), previous: dailyAverage(input.metrics, "sleep_hours", prev.from, prev.to, 3) },
      steps_per_day: { average: dailyAverage(input.metrics, "steps", b.from, b.to, 3), previous: dailyAverage(input.metrics, "steps", prev.from, prev.to, 3) },
      workouts: {
        count: workouts.length,
        total_minutes: round(workouts.reduce((s, w) => s + Number(w.duration_min ?? 0), 0)),
        kinds: [...new Set(workouts.map((w) => w.kind).filter(Boolean))],
        previous_count: prevWorkouts.length,
      },
    };
  }

  if (input.closed.has("doit")) closedSections.push("doit");
  else {
    const now = habitShare(input, b.from, b.to);
    const before = habitShare(input, prev.from, prev.to);
    const pct = (c: { done: number; planned: number }) => (c.planned === 0 ? null : Math.round((c.done / c.planned) * 100));
    out.habits = { done: now.done, planned: now.planned, percent: pct(now), previous_percent: pct(before) };
  }

  if (input.closed.has("skills")) closedSections.push("skills");
  else {
    const week = input.sessions.filter((s) => inRange(s.practiced_on, b.from, b.to));
    const byTitle = new Map<string, number>();
    for (const s of week) {
      const title = input.skills.find((k) => k.id === s.skill_id)?.title ?? "Навык";
      byTitle.set(title, (byTitle.get(title) ?? 0) + s.minutes);
    }
    out.skills = {
      practice_minutes: week.reduce((s, x) => s + x.minutes, 0),
      previous_minutes: input.sessions.filter((s) => inRange(s.practiced_on, prev.from, prev.to)).reduce((s, x) => s + x.minutes, 0),
      by_skill: [...byTitle].sort((a, c) => c[1] - a[1]).map(([title, minutes]) => ({ title, minutes })),
    };
  }

  if (input.closed.has("goals")) closedSections.push("goals");
  else {
    out.goals = {
      steps_done: input.goalSteps.filter((s) => inRange(s.done_on, b.from, b.to)).length,
      achievements: input.achievements.filter((a) => inRange(a.achieved_on, b.from, b.to)).map((a) => ({ title: a.title, date: a.achieved_on })),
    };
  }

  if (closedSections.length > 0) out.closed_sections = closedSections;
  out.note =
    "Среднее считается, только если в неделе не меньше трёх дней с данными, иначе null. " +
    (b.isCurrent ? "Неделя ещё идёт: число тренировок и минуты практики не сравнивай с полной прошлой неделей. " : "") +
    "Деньги и архив в итоги не входят.";
  return out;
}
