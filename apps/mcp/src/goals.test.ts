import assert from "node:assert/strict";
import { test } from "node:test";
import { checkNumbers, goalProgress, isOverdue } from "./goals.js";

const g = (o: object) => ({ status: "active", start_value: null, current_value: null, target_value: null, ...o });
const steps = (done: number, total: number) =>
  Array.from({ length: total }, (_, i) => ({ done_on: i < done ? "2026-10-01" : null }));

test("прогресс по числу работает в обе стороны и ограничен 0–100", () => {
  assert.deepEqual(goalProgress(g({ start_value: 78, current_value: 75.5, target_value: 72 }), []), { percent: 42, basis: "number" });
  assert.deepEqual(goalProgress(g({ start_value: 0, current_value: 320000, target_value: 1000000 }), []), { percent: 32, basis: "number" });
  assert.equal(goalProgress(g({ start_value: 10, current_value: 5, target_value: 20 }), []).percent, 0);
  assert.equal(goalProgress(g({ start_value: 10, current_value: 30, target_value: 20 }), []).percent, 100);
  assert.equal(goalProgress(g({ start_value: 10, target_value: 20 }), []).percent, 0);
  assert.equal(goalProgress(g({ start_value: 5, current_value: 5, target_value: 5 }), []).percent, 100);
});

test("прогресс по этапам, число главнее этапов, достигнутая цель 100%", () => {
  assert.deepEqual(goalProgress(g({}), steps(3, 8)), { percent: 38, basis: "steps" });
  assert.deepEqual(goalProgress(g({ start_value: 78, current_value: 76, target_value: 72 }), steps(8, 8)), { percent: 33, basis: "number" });
  assert.deepEqual(goalProgress(g({}), []), { percent: 0, basis: "none" });
  assert.deepEqual(goalProgress(g({ status: "achieved" }), []), { percent: 100, basis: "done" });
});

test("просрочка только у идущих целей со сроком", () => {
  assert.equal(isOverdue({ status: "active", target_date: "2026-10-10" }, "2026-10-11"), true);
  assert.equal(isOverdue({ status: "active", target_date: "2026-10-11" }, "2026-10-11"), false);
  assert.equal(isOverdue({ status: "paused", target_date: "2026-01-01" }, "2026-10-11"), false);
  assert.equal(isOverdue({ status: "active", target_date: null }, "2026-10-11"), false);
});

test("числовая часть цели: цель без начального значения отклоняется", () => {
  assert.equal(checkNumbers({ start_value: null, target_value: 72 }) !== null, true);
  assert.equal(checkNumbers({ start_value: 78, target_value: 72 }), null);
  assert.equal(checkNumbers({ start_value: 78, target_value: null }), null);
  assert.equal(checkNumbers({ start_value: null, target_value: null }), null);
});
