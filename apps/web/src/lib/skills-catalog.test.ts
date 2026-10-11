import assert from "node:assert/strict";
import { test } from "node:test";
import { daysAgoLabel, formatHours, formatSpan, levelSegments, skillStats } from "./skills-catalog.ts";

test("итоги занятий: границы 7 и 30 дней, занятия из будущего, переход года", () => {
  const sessions = [
    { practiced_on: "2026-10-11", minutes: 40 },
    { practiced_on: "2026-10-05", minutes: 60 },
    { practiced_on: "2026-10-04", minutes: 30 },
    { practiced_on: "2026-09-12", minutes: 20 },
    { practiced_on: "2026-09-11", minutes: 100 },
    { practiced_on: "2026-10-20", minutes: 5 },
  ];
  assert.deepEqual(skillStats(sessions, "2026-10-11"), {
    totalMinutes: 255, last30Minutes: 150, last7Minutes: 100, lastPracticedOn: "2026-10-11", daysSinceLast: 0,
  });
  assert.deepEqual(skillStats([], "2026-10-11"), {
    totalMinutes: 0, last30Minutes: 0, last7Minutes: 0, lastPracticedOn: null, daysSinceLast: null,
  });
  assert.equal(skillStats([{ practiced_on: "2026-12-31", minutes: 10 }, { practiced_on: "2027-01-02", minutes: 10 }], "2027-01-03").daysSinceLast, 1);
});

test("формат времени и подписи", () => {
  assert.deepEqual([0, 25, 59, 60, 220, 599, 600, 5160].map(formatSpan), ["0 ч", "25 м", "59 м", "1 ч", "3 ч 40 м", "9 ч 59 м", "10 ч", "86 ч"]);
  assert.deepEqual([0, 30, 870, 90, 60].map(formatHours), ["0", "0,5", "14,5", "1,5", "1"]);
  assert.deepEqual([null, 0, 1, 2, 5, 9, 21].map(daysAgoLabel), [
    "ещё не занимался", "занимался сегодня", "занимался вчера", "занимался 2 дня назад",
    "занимался 5 дней назад", "занимался 9 дней назад", "занимался 21 день назад",
  ]);
});

test("десять делений уровня: есть, до цели, пусто", () => {
  assert.deepEqual(levelSegments(4, 8), ["filled", "filled", "filled", "filled", "target", "target", "target", "target", "empty", "empty"]);
  assert.deepEqual(levelSegments(null, null), Array(10).fill("empty"));
  assert.deepEqual(levelSegments(6, 3), ["filled", "filled", "filled", "filled", "filled", "filled", "empty", "empty", "empty", "empty"]);
});
