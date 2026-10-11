import assert from "node:assert/strict";
import { test } from "node:test";
import {
  average, baselineOf, dailySeries, formatHours, mealTotals, recoveryScore, sleepScore, strainScore,
} from "./health-scores.ts";

test("оценка сна: длительность и доля глубокого сна и REM", () => {
  assert.equal(sleepScore(8), 100);
  assert.equal(sleepScore(6), 75);
  assert.equal(sleepScore(4), 50);
  assert.equal(sleepScore(11), 90);
  assert.equal(sleepScore(8, 3.4), 100);
  assert.equal(sleepScore(8, 1.2), 81);
  assert.equal(sleepScore(0, 0), 0);
});

test("восстановление: личная норма, вклад сна, нет данных → нет оценки", () => {
  const base = { baselineHrv: 50, baselineRestingHr: 55 };
  assert.equal(recoveryScore({ ...base, hrv: 50, restingHr: 55, sleep: 70 }), 70);
  assert.equal(recoveryScore({ ...base, hrv: 60, restingHr: 52, sleep: 90 }), 95);
  assert.equal(recoveryScore({ ...base, hrv: 35, restingHr: 64, sleep: 50 }), 37);
  assert.equal(recoveryScore({ ...base, hrv: null, restingHr: 55, sleep: 70 }), null);
  assert.equal(recoveryScore({ ...base, hrv: 50, restingHr: 0, sleep: 70 }), null);
  assert.equal(baselineOf([1, 2, 3, 4]), null);
  assert.equal(baselineOf([1, 2, 3, 4, 5]), 3);
});

test("нагрузка: тяжесть, пульс, насыщающая кривая", () => {
  assert.equal(strainScore([]), 0);
  assert.equal(strainScore([{ performed_on: "d", duration_min: 35, avg_hr: null, rpe: 6 }]), 16);
  assert.equal(strainScore([{ performed_on: "d", duration_min: 120, avg_hr: null, rpe: 10 }]), 63);
  assert.equal(strainScore([{ performed_on: "d", duration_min: 60, avg_hr: 150, rpe: null }]), 33);
  assert.equal(strainScore([{ performed_on: "d", duration_min: null, avg_hr: 150, rpe: 5 }]), 0);
});

test("питание, ряды по дням, среднее и формат часов", () => {
  assert.deepEqual(mealTotals([{ kcal: 520, protein_g: 30, fat_g: null, carbs_g: 60 }, { kcal: null, protein_g: null, fat_g: 12, carbs_g: null }]), {
    kcal: 520, protein: 30, fat: 12, carbs: 60,
  });
  const series = dailySeries(
    [
      { day: "a", metric: "x", value: 1, source: "ai" },
      { day: "a", metric: "x", value: 2, source: "apple_health" },
      { day: "a", metric: "x", value: 3, source: "app" },
      { day: "b", metric: "x", value: 9 },
      { day: "b", metric: "y", value: 5 },
    ],
    "x",
  );
  assert.deepEqual([...series], [["a", 2], ["b", 9]]);
  assert.equal(average([]), null);
  assert.deepEqual([7.5, 7.333, 0.99, 8].map(formatHours), ["7 ч 30 м", "7 ч 20 м", "0 ч 59 м", "8 ч 00 м"]);
});
