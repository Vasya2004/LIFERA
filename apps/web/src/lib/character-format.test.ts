import assert from "node:assert/strict";
import { test } from "node:test";
import { capitalize, deltaLabel, formatCount, formatMoney } from "./character-format.ts";

test("числа и деньги по-русски, неизвестная валюта не ломает страницу", () => {
  assert.match(formatCount(7586), /^7\s586$/);
  assert.match(formatCount(7585.6), /^7\s586$/);
  assert.match(formatMoney(1240000, "RUB"), /1\s240\s000/);
  assert.match(formatMoney(1240000, "RUB"), /₽/);
  assert.match(formatMoney(800, "USD"), /800/);
  assert.match(formatMoney(5, "ЧТО-ТО"), /5\s+ЧТО-ТО/);
});

test("подпись динамики: рост, падение, без изменений, нет сравнения", () => {
  const fmt = (n: number) => String(n);
  assert.equal(deltaLabel("up", 25, fmt), "▲ +25");
  assert.equal(deltaLabel("down", -900, fmt), "▼ −900");
  assert.equal(deltaLabel("flat", 0, fmt), "= без изменений");
  assert.equal(deltaLabel(null, null, fmt), "");
  assert.equal(deltaLabel("up", null, fmt), "");
});

test("первая буква заглавная", () => {
  assert.equal(capitalize("воскресенье, 11 октября"), "Воскресенье, 11 октября");
  assert.equal(capitalize(""), "");
});
