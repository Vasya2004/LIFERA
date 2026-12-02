import { expect, test } from "vitest";
import { closedModules, normalizeClosed } from "./ai-access";

test("нет настройки: закрыты личные текстовые блоки", () => {
  expect(closedModules(undefined)).toEqual(["journal", "wishlist", "archive"]);
  expect(closedModules(null)).toEqual(["journal", "wishlist", "archive"]);
  expect(closedModules("мусор")).toEqual(["journal", "wishlist", "archive"]);
});

test("сохранённый пустой список: всё открыто", () => {
  expect(closedModules([])).toEqual([]);
});

test("деньги и неизвестное в списке не показываются как переключаемые", () => {
  expect(closedModules(["wealthera", "health", "что-то", 5])).toEqual(["health"]);
});

test("normalizeClosed: проверка и порядок", () => {
  expect(normalizeClosed(["health", "archive", "health"])).toEqual(["health", "archive"]);
  expect(normalizeClosed([])).toEqual([]);
  expect(normalizeClosed(["wealthera"])).toBeNull();
  expect(normalizeClosed("archive")).toBeNull();
});
