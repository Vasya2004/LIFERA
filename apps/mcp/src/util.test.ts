import assert from "node:assert/strict";
import { test } from "node:test";
import { effectiveHiddenModules, isModuleClosed, isValidDate, localToday, moduleOfTable, parseHiddenModules, summaryOf } from "./util.js";

test("isValidDate принимает только настоящие даты в формате ГГГГ-ММ-ДД", () => {
  assert.equal(isValidDate("2026-10-11"), true);
  assert.equal(isValidDate("2024-02-29"), true);
  assert.equal(isValidDate("2026-02-29"), false);
  assert.equal(isValidDate("2026-13-01"), false);
  assert.equal(isValidDate("11.10.2026"), false);
  assert.equal(isValidDate("2026-1-1"), false);
  assert.equal(isValidDate(""), false);
});

test("localToday возвращает дату по местному времени", () => {
  assert.match(localToday(), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(localToday(new Date(2026, 9, 11, 23, 30)), "2026-10-11");
  assert.equal(localToday(new Date(2026, 9, 11, 0, 5)), "2026-10-11");
});

test("parseHiddenModules оставляет только известные блоки", () => {
  assert.deepEqual(parseHiddenModules(["journal", "health", "nope", 5]), ["journal", "health"]);
  assert.deepEqual(parseHiddenModules("health"), []);
  assert.deepEqual(parseHiddenModules(null), []);
});

test("деньги и настройки закрыты всегда, остальное по настройке", () => {
  assert.equal(isModuleClosed("wealthera", []), true);
  assert.equal(isModuleClosed("settings", []), true);
  assert.equal(isModuleClosed("health", []), false);
  assert.equal(isModuleClosed("health", ["health"]), true);
  assert.equal(isModuleClosed("journal", ["health"]), false);
});

test("moduleOfTable знает таблицы блоков", () => {
  assert.equal(moduleOfTable("meals"), "health");
  assert.equal(moduleOfTable("events"), "journal");
  assert.equal(moduleOfTable("wealthera_accounts"), "wealthera");
  assert.equal(moduleOfTable("auth_users"), null);
});

test("summaryOf выбирает понятное описание записи", () => {
  assert.equal(summaryOf("meals", { description: "Гречка с курицей", kcal: 500 }), "Гречка с курицей");
  assert.equal(summaryOf("events", { kind: "mood", body: "Хорошее настроение" }), "Хорошее настроение");
  assert.equal(summaryOf("health_metrics", { metric: "weight", value: 79.9 }), "weight: 79.9");
  assert.equal(summaryOf("workouts", { kind: "run" }), "run");
  assert.equal(summaryOf("events", {}), "events");
  assert.equal(summaryOf("events", null), "");
  assert.equal(summaryOf("events", { body: "x".repeat(200) }).length, 80);
});

test("дневник и архив закрыты от ИИ по умолчанию, пока пользователь сам не задал настройку", () => {
  assert.deepEqual(effectiveHiddenModules(undefined), ["journal", "wishlist", "archive"]);
  assert.deepEqual(effectiveHiddenModules(null), ["journal", "wishlist", "archive"]);
  assert.deepEqual(effectiveHiddenModules("health"), ["journal", "wishlist", "archive"]); // испорченная настройка не открывает личные записи
  assert.deepEqual(effectiveHiddenModules({ a: 1 }), ["journal", "wishlist", "archive"]);
  assert.deepEqual(effectiveHiddenModules([]), []); // явная настройка «ничего не скрывать» открывает архив
  assert.deepEqual(effectiveHiddenModules(["journal"]), ["journal"]);
  assert.deepEqual(effectiveHiddenModules(["archive", "journal", "nope"]), ["archive", "journal"]);
  assert.equal(isModuleClosed("archive", effectiveHiddenModules(undefined)), true);
  assert.equal(isModuleClosed("journal", effectiveHiddenModules(undefined)), true);
  assert.equal(isModuleClosed("archive", effectiveHiddenModules([])), false);
  assert.equal(moduleOfTable("archive_items"), "archive");
});
