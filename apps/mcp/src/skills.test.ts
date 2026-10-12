import assert from "node:assert/strict";
import { test } from "node:test";
import { UUID_PATTERN, matchSkill, skillStats } from "./skills.js";

test("итоги по занятиям: границы 7 и 30 дней, будущее, переход года", () => {
  const sessions = [
    { practiced_on: "2026-10-11", minutes: 40 },
    { practiced_on: "2026-10-05", minutes: 60 },
    { practiced_on: "2026-10-04", minutes: 30 },
    { practiced_on: "2026-09-12", minutes: 20 },
    { practiced_on: "2026-09-11", minutes: 100 },
    { practiced_on: "2026-10-20", minutes: 5 },
  ];
  assert.deepEqual(skillStats(sessions, "2026-10-11"), {
    total_minutes: 255,
    last_30_days_minutes: 150,
    last_7_days_minutes: 100,
    last_practiced_on: "2026-10-11",
    days_since_last_practice: 0,
  });
  assert.deepEqual(skillStats([], "2026-10-11"), {
    total_minutes: 0,
    last_30_days_minutes: 0,
    last_7_days_minutes: 0,
    last_practiced_on: null,
    days_since_last_practice: null,
  });
  assert.equal(skillStats([{ practiced_on: "2026-12-31", minutes: 10 }], "2027-01-02").days_since_last_practice, 2);
});

const skills = [
  { id: "a1", title: "Английский" },
  { id: "a2", title: "Английская литература" },
  { id: "a3", title: "Гитара" },
  { id: "a4", title: "Гитара" },
  { id: "a5", title: "Программирование" },
];

test("поиск навыка по названию: точное совпадение важнее вхождения, регистр не важен", () => {
  assert.deepEqual(matchSkill(skills, "  программирование "), { skill: skills[4] });
  assert.deepEqual(matchSkill(skills, "АНГЛИЙСКИЙ"), { skill: skills[0] }); // точное, хотя «Английская…» тоже похоже
  assert.deepEqual(matchSkill(skills, "програм"), { skill: skills[4] }); // по вхождению
});

test("поиск навыка: неоднозначные и ненайденные дают понятную ошибку со списком", () => {
  const twins = matchSkill(skills, "гитара");
  assert.ok("error" in twins && /несколько/.test(twins.error) && twins.error.includes("a3") && twins.error.includes("a4"));
  const several = matchSkill(skills, "англи");
  assert.ok("error" in several && /Подходит несколько/.test(several.error));
  const none = matchSkill(skills, "кулинария");
  assert.ok("error" in none && /не найден/.test(none.error) && none.error.includes("Гитара"));
  const empty = matchSkill([], "что-то");
  assert.ok("error" in empty && /add_skill/.test(empty.error));
  assert.ok("error" in matchSkill(skills, "   "));
});

test("номер навыка распознаётся по формату UUID", () => {
  assert.equal(UUID_PATTERN.test("3e2ec6cd-dcc6-42ba-8593-a4903e3808d5"), true);
  assert.equal(UUID_PATTERN.test("Английский"), false);
  assert.equal(UUID_PATTERN.test("3e2ec6cd-dcc6-42ba-8593"), false);
});
