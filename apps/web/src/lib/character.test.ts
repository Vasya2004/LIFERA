import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCharacter, characterName, localDay, trendOf, type CharacterInput } from "./character.ts";

const TODAY = "2026-10-11";
const empty: CharacterInput = {
  today: TODAY, name: "Вася", metrics: [], workouts: [], accounts: [], holdings: [], movements: [],
  skills: [], sessions: [], archive: [], goals: [], steps: [], achievements: [],
};
const build = (patch: Partial<CharacterInput>) => buildCharacter({ ...empty, ...patch });
const metric = (day: string, name: string, value: number, source = "app") => ({ day, metric: name, value, source });

test("тренд: нет данных для сравнения → стрелки нет; допуск считает «без изменений»", () => {
  assert.equal(trendOf(null, 5), null);
  assert.equal(trendOf(5, null), null);
  assert.equal(trendOf(6, 5), "up");
  assert.equal(trendOf(4, 5), "down");
  assert.equal(trendOf(5, 5), "flat");
  assert.equal(trendOf(5.05, 5, 0.1), "flat");
  assert.equal(trendOf(5.2, 5, 0.1), "up");
});

test("имя: профиль, потом почта до @, потом «Персонаж»", () => {
  assert.equal(characterName("  Вася ", "a@b.c"), "Вася");
  assert.equal(characterName(null, "vasya13nom@gmail.com"), "vasya13nom");
  assert.equal(characterName("", ""), "Персонаж");
  assert.equal(characterName(undefined, undefined), "Персонаж");
});

test("пустой аккаунт: нигде не ноль вместо «нет данных»", () => {
  const c = build({});
  assert.deepEqual(c.health.sleepHours, { value: null, previous: null, trend: null });
  assert.deepEqual(c.health.steps, { value: null, previous: null, trend: null });
  assert.equal(c.health.workouts.value, 0); // тренировок за период реально ноль, а не «нет данных»
  assert.deepEqual(c.capital.totals, []);
  assert.equal(c.skills.practiceMinutes.value, null);
  assert.equal(c.skills.averageLevel, null);
  assert.equal(c.knowledge.booksFinishedThisYear, null);
  assert.equal(c.knowledge.newKnowledge.value, null);
  assert.deepEqual(c.knowledge.readingNow, []);
  assert.deepEqual(c.spheres.other, { goals: [], achievements: [] });
});

test("здоровье: среднее по дням с записями, неделя против прошлой недели, источник надёжнее учитывается", () => {
  const metrics = [
    metric("2026-10-11", "sleep_hours", 7), metric("2026-10-10", "sleep_hours", 6),   // эта неделя: среднее 6,5
    metric("2026-10-04", "sleep_hours", 6), metric("2026-10-03", "sleep_hours", 5),   // прошлая: 5,5 (возраст 7 и 8)
    metric("2026-09-27", "sleep_hours", 9),                                           // старше 13 дней: не учитывается
    metric("2026-10-11", "steps", 9000), metric("2026-10-11", "steps", 8000, "apple_health"), // apple_health главнее
    metric("2026-10-04", "steps", 6000),  // 7 дней назад: уже прошлая неделя
  ];
  const c = build({ metrics });
  assert.equal(c.health.sleepHours.value, 6.5);
  assert.equal(c.health.sleepHours.previous, 5.5);
  assert.equal(c.health.sleepHours.trend, "up");
  assert.equal(c.health.steps.value, 8000);
  assert.equal(c.health.steps.previous, 6000);
  assert.equal(c.health.steps.trend, "up");
});

test("здоровье: если прошлой недели нет, стрелки нет, значение есть", () => {
  const c = build({ metrics: [metric("2026-10-11", "sleep_hours", 7)] });
  assert.equal(c.health.sleepHours.value, 7);
  assert.equal(c.health.sleepHours.previous, null);
  assert.equal(c.health.sleepHours.trend, null);
});

test("тренировки: 30 дней против прошлых 30, границы включительно", () => {
  const days = ["2026-10-11", "2026-09-12", "2026-09-11", "2026-08-13", "2026-08-12", "2026-12-01"]; // возраст 0, 29, 30, 59, 60, будущее
  const c = build({ workouts: days.map((d) => ({ performed_on: d })) });
  assert.equal(c.health.workouts.value, 2); // 0 и 29 дней
  assert.equal(c.health.workouts.previous, 2); // 30 и 59 дней
  assert.equal(c.health.workouts.trend, "flat");
});

test("капитал: суммы по каждой валюте отдельно, вклад и динамика", () => {
  const c = build({
    accounts: [
      { id: "a1", balance: 1000000, currency: "RUB" },
      { id: "a2", balance: 500, currency: "USD" },
    ],
    holdings: [
      { quantity: 10, current_price: 24000, currency: "RUB" },
      { quantity: 2, current_price: 150, currency: "USD" },
    ],
    movements: [
      { account_id: "a1", type: "deposit", amount: 100000, occurred_at: "2026-10-01" },     // эти 30 дней
      { account_id: "a1", type: "withdrawal", amount: 15000, occurred_at: "2026-09-15" },   // эти 30 дней
      { account_id: "a1", type: "deposit", amount: 65000, occurred_at: "2026-08-20" },      // прошлые 30
      { account_id: "a1", type: "deposit", amount: 99999, occurred_at: "2026-06-01" },      // старше 60 дней
      { account_id: "a2", type: "deposit", amount: 50, occurred_at: "2026-10-10" },
      { account_id: "нет-такого", type: "deposit", amount: 777, occurred_at: "2026-10-10" }, // неизвестный счёт
    ],
  });
  assert.deepEqual(c.capital.totals, [
    { currency: "RUB", total: 1240000, cash: 1000000, portfolio: 240000 },
    { currency: "USD", total: 800, cash: 500, portfolio: 300 },
  ]);
  assert.deepEqual(c.capital.contribution, [
    { currency: "RUB", value: 85000, previous: 65000, trend: "up" },
    { currency: "USD", value: 50, previous: 0, trend: "up" },
  ]);
  assert.equal(c.capital.accountsCount, 2);
  assert.equal(c.capital.holdingsCount, 2);
});

test("навыки: практика 30 против 30, активные навыки и средний уровень", () => {
  const c = build({
    skills: [
      { id: "s1", status: "active", level: 4 },
      { id: "s2", status: "active", level: 3 },
      { id: "s3", status: "active", level: null },
      { id: "s4", status: "paused", level: 9 },
    ],
    sessions: [
      { practiced_on: "2026-10-11", minutes: 60 }, { practiced_on: "2026-09-12", minutes: 30 },
      { practiced_on: "2026-09-11", minutes: 45 }, { practiced_on: "2026-08-13", minutes: 15 },
      { practiced_on: "2026-08-12", minutes: 500 },
    ],
  });
  assert.equal(c.skills.practiceMinutes.value, 90);
  assert.equal(c.skills.practiceMinutes.previous, 60);
  assert.equal(c.skills.practiceMinutes.trend, "up");
  assert.equal(c.skills.activeCount, 3);
  assert.equal(c.skills.averageLevel, 3.5); // только активные навыки с уровнем
});

test("навыки есть, занятий нет: ноль минут, а не «нет данных»", () => {
  const c = build({ skills: [{ id: "s1", status: "active", level: 1 }] });
  assert.equal(c.skills.practiceMinutes.value, 0);
  assert.equal(c.skills.practiceMinutes.trend, "flat");
});

test("знания: книги за год, новые знания за 30 дней, что читаю сейчас", () => {
  const at = (day: string) => `${day}T12:00:00Z`;
  const c = build({
    archive: [
      { type: "book", title: "А", status: "done", finished_on: "2026-03-02", created_at: at("2026-01-01") },
      { type: "book", title: "Б", status: "done", finished_on: "2025-12-31", created_at: at("2025-12-01") }, // прошлый год
      { type: "book", title: "В", status: "done", finished_on: null, created_at: at("2026-05-05") },         // без даты: по добавлению
      { type: "book", title: "Г", status: "in_progress", finished_on: null, created_at: at("2026-09-01") },
      { type: "podcast", title: "Д", status: "in_progress", finished_on: null, created_at: at("2026-09-01") },
      { type: "knowledge", title: "з1", status: null, finished_on: null, created_at: at("2026-10-05") },
      { type: "knowledge", title: "з2", status: null, finished_on: null, created_at: at("2026-09-20") },
      { type: "knowledge", title: "з3", status: null, finished_on: null, created_at: at("2026-09-01") }, // прошлые 30
      { type: "note", title: "н", status: null, finished_on: null, created_at: at("2026-10-05") },       // заметки не считаются знаниями
    ],
  });
  assert.equal(c.knowledge.booksFinishedThisYear, 2);
  assert.equal(c.knowledge.newKnowledge.value, 2);
  assert.equal(c.knowledge.newKnowledge.previous, 1);
  assert.equal(c.knowledge.newKnowledge.trend, "up");
  assert.deepEqual(c.knowledge.readingNow, ["Г", "Д"]);
});

test("цели и достижения раскладываются по сферам, неизвестная сфера уходит в «Другое»", () => {
  const goal = (id: string, area: string, extra: object = {}) => ({
    id, title: id, area, status: "active", target_date: null, start_value: null, current_value: null, target_value: null, ...extra,
  });
  const c = build({
    goals: [
      goal("вес", "health", { start_value: 78, current_value: 75.5, target_value: 72 }),
      goal("английский", "skills", { target_date: "2026-10-01" }),
      goal("прочее", "other"),
      goal("странная", "money"),
      goal("пауза", "health", { status: "paused" }),
      goal("достигнута", "health", { status: "achieved" }),
    ],
    steps: [{ goal_id: "английский", done_on: "2026-10-01" }, { goal_id: "английский", done_on: null }],
    achievements: [
      { id: "1", title: "a", area: "health", achieved_on: "2026-01-01" },
      { id: "2", title: "b", area: "health", achieved_on: "2026-06-14" },
      { id: "3", title: "c", area: "health", achieved_on: "2026-03-01" },
      { id: "4", title: "d", area: "health", achieved_on: "2026-09-01" },
      { id: "5", title: "e", area: "capital", achieved_on: "2025-11-20" },
      { id: "6", title: "f", area: "weird", achieved_on: "2026-02-02" },
    ],
  });
  assert.deepEqual(c.spheres.health.goals, [{ id: "вес", title: "вес", percent: 42, overdue: false }]);
  assert.deepEqual(c.spheres.skills.goals, [{ id: "английский", title: "английский", percent: 50, overdue: true }]);
  assert.deepEqual(c.spheres.other.goals.map((g) => g.id), ["прочее", "странная"]);
  assert.deepEqual(c.spheres.health.achievements.map((a) => a.id), ["4", "2", "3"]); // три последних по дате
  assert.deepEqual(c.spheres.capital.achievements.map((a) => a.id), ["5"]);
  assert.deepEqual(c.spheres.other.achievements.map((a) => a.id), ["6"]);
});

test("localDay: метка времени → местный день; мусор → первые 10 символов", () => {
  assert.equal(localDay("2026-10-05T12:00:00Z"), "2026-10-05");
  assert.equal(localDay("не-дата-вообще"), "не-дата-во");
});
