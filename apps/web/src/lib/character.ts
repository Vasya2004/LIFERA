// Сводка «Персонаж»: считается из данных блоков, отдельных таблиц нет.
// Чистая логика: даты приходят строкой (местный день), строки таблиц передаёт страница.
// Правило для всех показателей: «больше значит лучше», стрелка показывает сравнение с прошлым периодом.

import { goalProgress, isOverdue } from "./goals-progress.ts";
import { average, dailySeries, type MetricRow, type WorkoutRow } from "./health-scores.ts";

export type Trend = "up" | "down" | "flat" | null;
export type Indicator = { value: number | null; previous: number | null; trend: Trend };

export type AccountRow = { id: string; balance: number; currency: string };
export type HoldingRow = { quantity: number; current_price: number; currency: string };
export type MovementRow = { account_id: string; type: string; amount: number; occurred_at: string };
export type SkillRow = { id: string; status: string; level: number | null };
export type SessionRow = { practiced_on: string; minutes: number };
export type ArchiveRow = {
  type: string;
  title: string;
  status: string | null;
  finished_on: string | null;
  created_at: string;
};
export type GoalRow = {
  id: string;
  title: string;
  area: string;
  status: string;
  target_date: string | null;
  start_value: number | null;
  current_value: number | null;
  target_value: number | null;
};
export type StepRow = { goal_id: string; done_on: string | null };
export type AchievementRow = { id: string; title: string; area: string; achieved_on: string };

export type CharacterInput = {
  today: string;
  name: string;
  metrics: MetricRow[];
  workouts: Pick<WorkoutRow, "performed_on">[];
  accounts: AccountRow[];
  holdings: HoldingRow[];
  movements: MovementRow[];
  skills: SkillRow[];
  sessions: SessionRow[];
  archive: ArchiveRow[];
  goals: GoalRow[];
  steps: StepRow[];
  achievements: AchievementRow[];
};

export type CurrencyTotal = { currency: string; total: number; cash: number; portfolio: number };
export type SphereKey = "health" | "capital" | "skills" | "knowledge";
export type SphereGoals = {
  goals: { id: string; title: string; percent: number; overdue: boolean }[];
  achievements: { id: string; title: string; achievedOn: string }[];
};

export type Character = {
  name: string;
  today: string;
  health: { sleepHours: Indicator; steps: Indicator; workouts: Indicator };
  capital: {
    totals: CurrencyTotal[];
    contribution: { currency: string; value: number; previous: number; trend: Trend }[];
    accountsCount: number;
    holdingsCount: number;
  };
  skills: { practiceMinutes: Indicator; activeCount: number; averageLevel: number | null };
  knowledge: { booksFinishedThisYear: number | null; newKnowledge: Indicator; readingNow: string[] };
  spheres: Record<SphereKey | "other", SphereGoals>;
};

const DAY_MS = 86400000;
const SPHERES: SphereKey[] = ["health", "capital", "skills", "knowledge"];

function dayNumber(iso: string): number {
  return Math.floor(Date.parse(`${iso}T00:00:00Z`) / DAY_MS);
}

/** Возраст дня: 0 — сегодня, 1 — вчера. */
function ageOf(day: string, today: string): number {
  return dayNumber(today) - dayNumber(day);
}

/** Местный день для метки времени из базы (created_at). */
export function localDay(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso.slice(0, 10) : date.toLocaleDateString("sv-SE");
}

export function trendOf(value: number | null, previous: number | null, tolerance = 0): Trend {
  if (value === null || previous === null) return null;
  const delta = value - previous;
  if (Math.abs(delta) <= tolerance) return "flat";
  return delta > 0 ? "up" : "down";
}

function indicator(value: number | null, previous: number | null, tolerance = 0): Indicator {
  return { value, previous, trend: trendOf(value, previous, tolerance) };
}

function windowAverage(series: Map<string, number>, today: string, fromAge: number, toAge: number): number | null {
  const values: number[] = [];
  for (const [day, value] of series) {
    const age = ageOf(day, today);
    if (age >= fromAge && age <= toAge) values.push(value);
  }
  return average(values);
}

function countIn(days: string[], today: string, fromAge: number, toAge: number): number {
  return days.filter((day) => {
    const age = ageOf(day, today);
    return age >= fromAge && age <= toAge;
  }).length;
}

/** Имя персонажа: имя из профиля, иначе часть почты до «@», иначе «Персонаж». */
export function characterName(profileName: string | null | undefined, email: string | null | undefined): string {
  const fromProfile = profileName?.trim();
  if (fromProfile) return fromProfile;
  const fromEmail = email?.split("@")[0]?.trim();
  return fromEmail || "Персонаж";
}

export function buildCharacter(input: CharacterInput): Character {
  const { today } = input;

  // Здоровье: средние по дням, в которые есть записи; за неделю против предыдущей недели
  const sleep = dailySeries(input.metrics, "sleep_hours");
  const steps = dailySeries(input.metrics, "steps");
  const workoutDays = input.workouts.map((w) => w.performed_on);
  const health = {
    sleepHours: indicator(windowAverage(sleep, today, 0, 6), windowAverage(sleep, today, 7, 13), 5 / 60),
    steps: indicator(windowAverage(steps, today, 0, 6), windowAverage(steps, today, 7, 13), 100),
    workouts: indicator(countIn(workoutDays, today, 0, 29), countIn(workoutDays, today, 30, 59)),
  };

  // Капитал: по каждой валюте отдельно, без пересчёта (курсов нет)
  const totalsMap = new Map<string, CurrencyTotal>();
  const bucket = (currency: string) => {
    let entry = totalsMap.get(currency);
    if (!entry) {
      entry = { currency, total: 0, cash: 0, portfolio: 0 };
      totalsMap.set(currency, entry);
    }
    return entry;
  };
  for (const account of input.accounts) {
    const entry = bucket(account.currency);
    entry.cash += account.balance;
    entry.total += account.balance;
  }
  for (const holding of input.holdings) {
    const entry = bucket(holding.currency);
    const value = holding.quantity * holding.current_price;
    entry.portfolio += value;
    entry.total += value;
  }
  const currencyOfAccount = new Map(input.accounts.map((a) => [a.id, a.currency]));
  const flow = new Map<string, { value: number; previous: number }>();
  for (const movement of input.movements) {
    const currency = currencyOfAccount.get(movement.account_id);
    if (!currency) continue;
    const age = ageOf(movement.occurred_at, today);
    if (age < 0 || age > 59) continue;
    const signed = movement.type === "withdrawal" ? -movement.amount : movement.amount;
    const entry = flow.get(currency) ?? { value: 0, previous: 0 };
    if (age <= 29) entry.value += signed;
    else entry.previous += signed;
    flow.set(currency, entry);
  }
  const totals = [...totalsMap.values()].sort((a, b) => b.total - a.total || a.currency.localeCompare(b.currency));
  const capital = {
    totals,
    contribution: [...flow]
      .map(([currency, v]) => ({ currency, value: v.value, previous: v.previous, trend: trendOf(v.value, v.previous) }))
      .sort((a, b) => a.currency.localeCompare(b.currency)),
    accountsCount: input.accounts.length,
    holdingsCount: input.holdings.length,
  };

  // Навыки: минуты практики за 30 дней против прошлых 30
  const sessionSum = (fromAge: number, toAge: number) =>
    input.sessions.reduce((sum, s) => {
      const age = ageOf(s.practiced_on, today);
      return age >= fromAge && age <= toAge ? sum + s.minutes : sum;
    }, 0);
  const active = input.skills.filter((s) => s.status === "active");
  const levels = active.map((s) => s.level).filter((level): level is number => level !== null);
  const skills = {
    practiceMinutes: input.skills.length === 0 ? indicator(null, null) : indicator(sessionSum(0, 29), sessionSum(30, 59)),
    activeCount: active.length,
    averageLevel: levels.length === 0 ? null : Math.round((levels.reduce((s, l) => s + l, 0) / levels.length) * 10) / 10,
  };

  // Знания: книги за текущий год (по дате окончания, иначе по дате добавления), новые знания за 30 дней
  const year = today.slice(0, 4);
  const books = input.archive.filter((item) => item.type === "book");
  const finishedThisYear = books.filter(
    (book) => book.status === "done" && (book.finished_on ?? localDay(book.created_at)).startsWith(year),
  ).length;
  const knowledgeDays = input.archive.filter((item) => item.type === "knowledge").map((item) => localDay(item.created_at));
  const knowledge = {
    booksFinishedThisYear: books.length === 0 ? null : finishedThisYear,
    newKnowledge:
      input.archive.length === 0
        ? indicator(null, null)
        : indicator(countIn(knowledgeDays, today, 0, 29), countIn(knowledgeDays, today, 30, 59)),
    readingNow: input.archive
      .filter((item) => (item.type === "book" || item.type === "podcast") && item.status === "in_progress")
      .map((item) => item.title)
      .slice(0, 3),
  };

  // Цели и достижения по сферам; неизвестная сфера попадает в «Другое»
  const sphereOf = (area: string): SphereKey | "other" => (SPHERES.includes(area as SphereKey) ? (area as SphereKey) : "other");
  const spheres = {
    health: { goals: [], achievements: [] },
    capital: { goals: [], achievements: [] },
    skills: { goals: [], achievements: [] },
    knowledge: { goals: [], achievements: [] },
    other: { goals: [], achievements: [] },
  } as Record<SphereKey | "other", SphereGoals>;
  for (const goal of input.goals) {
    if (goal.status !== "active") continue;
    const progress = goalProgress(goal, input.steps.filter((step) => step.goal_id === goal.id));
    spheres[sphereOf(goal.area)].goals.push({
      id: goal.id,
      title: goal.title,
      percent: progress.percent,
      overdue: isOverdue(goal, today),
    });
  }
  const recent = [...input.achievements].sort((a, b) => b.achieved_on.localeCompare(a.achieved_on));
  for (const achievement of recent) {
    const target = spheres[sphereOf(achievement.area)].achievements;
    if (target.length < 3) target.push({ id: achievement.id, title: achievement.title, achievedOn: achievement.achieved_on });
  }

  return { name: input.name, today, health, capital, skills, knowledge, spheres };
}
