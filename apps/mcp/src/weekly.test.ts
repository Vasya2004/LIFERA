import assert from "node:assert/strict";
import { test } from "node:test";
import { bounds, buildWeekly, weekStart, type WeeklyInput } from "./weekly.js";

function input(extra: Partial<WeeklyInput> = {}): WeeklyInput {
  return { today: "2026-10-18", offset: 0, closed: new Set(), metrics: [], workouts: [], habits: [], logs: [], skills: [], sessions: [], goalSteps: [], achievements: [], ...extra };
}

test("неделя начинается с понедельника", () => {
  assert.equal(weekStart("2026-10-13"), "2026-10-12");
  assert.equal(weekStart("2026-10-18"), "2026-10-12");
  assert.deepEqual(bounds("2026-10-13", 0), { from: "2026-10-12", to: "2026-10-18", isCurrent: true, elapsedDays: 2 });
  assert.deepEqual(bounds("2026-10-13", -1), { from: "2026-10-05", to: "2026-10-11", isCurrent: false, elapsedDays: 7 });
});

test("сон и шаги считаются при трёх днях с данными, иначе null", () => {
  const rows = [
    { day: "2026-10-12", metric: "sleep_hours", value: 7 },
    { day: "2026-10-13", metric: "sleep_hours", value: 8 },
    { day: "2026-10-14", metric: "sleep_hours", value: 6 },
    { day: "2026-10-12", metric: "steps", value: 5000 },
  ];
  const out = buildWeekly(input({ metrics: rows })) as { health: { sleep_hours_per_night: { average: number | null }; steps_per_day: { average: number | null } } };
  assert.equal(out.health.sleep_hours_per_night.average, 7);
  assert.equal(out.health.steps_per_day.average, null);
});

test("закрытые блоки не попадают в ответ", () => {
  const out = buildWeekly(input({ closed: new Set(["health", "goals"]), habits: [{ id: "a", title: "Зарядка", weekdays: [0, 1, 2, 3, 4, 5, 6] }] })) as Record<string, unknown>;
  assert.equal("health" in out, false);
  assert.equal("goals" in out, false);
  assert.ok("habits" in out);
  assert.deepEqual(out.closed_sections, ["health", "goals"]);
  assert.equal(JSON.stringify(out).includes("wealthera"), false);
});

test("привычки, практика, этапы целей и достижения за неделю", () => {
  const out = buildWeekly(
    input({
      habits: [{ id: "a", title: "Зарядка", weekdays: [0, 1, 2, 3, 4, 5, 6] }],
      logs: ["2026-10-12", "2026-10-13"].map((log_date) => ({ habit_id: "a", log_date })),
      skills: [{ id: "s", title: "Английский" }],
      sessions: [{ skill_id: "s", practiced_on: "2026-10-14", minutes: 60 }, { skill_id: "s", practiced_on: "2026-10-01", minutes: 100 }],
      goalSteps: [{ done_on: "2026-10-15" }, { done_on: "2026-10-01" }, { done_on: null }],
      achievements: [{ title: "Полумарафон", achieved_on: "2026-10-16" }],
    }),
  ) as { habits: { done: number; planned: number; percent: number }; skills: { practice_minutes: number; by_skill: unknown[] }; goals: { steps_done: number; achievements: unknown[] } };
  assert.equal(out.habits.planned, 7);
  assert.equal(out.habits.done, 2);
  assert.equal(out.habits.percent, 29);
  assert.equal(out.skills.practice_minutes, 60);
  assert.deepEqual(out.skills.by_skill, [{ title: "Английский", minutes: 60 }]);
  assert.equal(out.goals.steps_done, 1);
  assert.equal(out.goals.achievements.length, 1);
});
