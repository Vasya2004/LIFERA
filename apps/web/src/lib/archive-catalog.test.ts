import assert from "node:assert/strict";
import { test } from "node:test";
import { formatTags, matchesQuery, parseTags, plural, statusLabel, typeDef } from "./archive-catalog.ts";

test("теги: строчные, без повторов и «#», не больше 10 и 30 символов", () => {
  assert.deepEqual(parseTags("Привычки, психология , привычки"), ["привычки", "психология"]);
  assert.deepEqual(parseTags("#идеи; система\nзаметки"), ["идеи", "система", "заметки"]);
  assert.deepEqual(parseTags(""), []);
  assert.deepEqual(parseTags(" , ,, "), []);
  assert.equal(parseTags(Array.from({ length: 15 }, (_, i) => "т" + i).join(",")).length, 10);
  assert.equal(parseTags("x".repeat(50))[0]?.length, 30);
  assert.equal(formatTags(["a", "b"]), "a, b");
  assert.equal(formatTags(null), "");
});

test("поиск по названию, автору, тексту и тегам без учёта регистра", () => {
  const item = { title: "Атомные привычки", creator: "Джеймс Клир", body: "Правило двух минут", tags: ["психология"] };
  assert.equal(matchesQuery(item, ""), true);
  assert.equal(matchesQuery(item, "  "), true);
  for (const q of ["ПРИВЫЧ", "клир", "двух минут", "психол"]) assert.equal(matchesQuery(item, q), true, q);
  assert.equal(matchesQuery(item, "кулинария"), false);
  assert.equal(matchesQuery({ title: "x", creator: null, body: null, tags: null }, "y"), false);
});

test("подписи статусов зависят от вида", () => {
  assert.equal(statusLabel("book", "in_progress"), "Читаю");
  assert.equal(statusLabel("podcast", "in_progress"), "Слушаю");
  assert.equal(statusLabel("book", null), "");
  assert.equal(statusLabel("note", "done"), "done");
  assert.equal(typeDef("book")?.consumable, true);
  assert.equal(typeDef("knowledge")?.consumable, false);
  assert.equal(typeDef("zzz"), undefined);
  assert.equal(typeDef("book")?.single, "Книга");
});

test("склонение: 1 запись, 2 записи, 5 записей, 21 запись, 11 записей", () => {
  const p = (n: number) => plural(n, "запись", "записи", "записей");
  assert.deepEqual([1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 101, 111, 0].map(p), [
    "запись", "записи", "записи", "записей", "записей", "записей", "записей", "запись", "записи", "записей", "запись", "записей", "записей",
  ]);
});
