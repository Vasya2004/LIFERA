import test from "node:test";
import assert from "node:assert/strict";
import { closedModules, normalizeClosed } from "./ai-access.ts";

test("нет настройки: закрыт только архив", () => {
  assert.deepEqual(closedModules(undefined), ["archive"]);
  assert.deepEqual(closedModules(null), ["archive"]);
  assert.deepEqual(closedModules("мусор"), ["archive"]);
});

test("сохранённый пустой список: всё открыто", () => {
  assert.deepEqual(closedModules([]), []);
});

test("деньги и неизвестное в списке не показываются как переключаемые", () => {
  assert.deepEqual(closedModules(["wealthera", "health", "что-то", 5]), ["health"]);
});

test("normalizeClosed: проверка и порядок", () => {
  assert.deepEqual(normalizeClosed(["health", "archive", "health"]), ["health", "archive"]);
  assert.deepEqual(normalizeClosed([]), []);
  assert.equal(normalizeClosed(["wealthera"]), null);
  assert.equal(normalizeClosed("archive"), null);
});
