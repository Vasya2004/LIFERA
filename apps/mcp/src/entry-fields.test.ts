import test from "node:test";
import assert from "node:assert/strict";
import { checkFields, diffFields, likePattern } from "./entry-fields.js";

test("неразрешённая таблица", () => {
  const r = checkFields("wealthera_accounts", { balance: 1 });
  assert.equal(r.ok, false);
});

test("служебные поля менять нельзя", () => {
  assert.equal(checkFields("meals", { user_id: "x" }).ok, false);
  assert.equal(checkFields("events", { source: "app" }).ok, false);
});

test("пустой набор и неверный тип", () => {
  assert.equal(checkFields("meals", {}).ok, false);
  assert.equal(checkFields("meals", { kcal: -5 }).ok, false);
  assert.equal(checkFields("workouts", { rpe: 11 }).ok, false);
});

test("корректные поля проходят, null очищает", () => {
  const r = checkFields("meals", { kcal: 450, meal_type: null });
  assert.equal(r.ok, true);
});

test("diffFields показывает только отличия", () => {
  assert.deepEqual(diffFields({ kcal: 400, description: "а" }, { kcal: 450, description: "а" }), {
    kcal: { from: 400, to: 450 },
  });
});

test("likePattern экранирует шаблонные символы", () => {
  assert.equal(likePattern("50%_"), "%50\\%\\_%");
});
