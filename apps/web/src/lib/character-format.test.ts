import { expect, test } from "vitest";
import { capitalize, deltaLabel, formatCount, formatMoney } from "./character-format";

test("числа и деньги по-русски, неизвестная валюта не ломает страницу", () => {
  expect(formatCount(7586)).toMatch(/^7\s586$/);
  expect(formatCount(7585.6)).toMatch(/^7\s586$/);
  expect(formatMoney(1240000, "RUB")).toMatch(/1\s240\s000/);
  expect(formatMoney(1240000, "RUB")).toMatch(/₽/);
  expect(formatMoney(800, "USD")).toMatch(/800/);
  expect(formatMoney(5, "ЧТО-ТО")).toMatch(/5\s+ЧТО-ТО/);
});

test("подпись динамики: рост, падение, без изменений, нет сравнения", () => {
  const fmt = (n: number) => String(n);
  expect(deltaLabel("up", 25, fmt)).toBe("▲ +25");
  expect(deltaLabel("down", -900, fmt)).toBe("▼ −900");
  expect(deltaLabel("flat", 0, fmt)).toBe("= без изменений");
  expect(deltaLabel(null, null, fmt)).toBe("");
  expect(deltaLabel("up", null, fmt)).toBe("");
});

test("первая буква заглавная", () => {
  expect(capitalize("воскресенье, 11 октября")).toBe("Воскресенье, 11 октября");
  expect(capitalize("")).toBe("");
});
