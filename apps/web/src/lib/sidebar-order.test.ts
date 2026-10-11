import assert from "node:assert/strict";
import { test } from "node:test";
import { PINNED_FIRST, applyOrder, parseOrder } from "./sidebar-order.ts";

const sections = [{ key: "a" }, { key: "b" }, { key: "c" }];
const keys = (order: unknown) => applyOrder(sections, order).map((s) => s.key).join("");

test("без сохранённого порядка блоки идут как объявлены", () => {
  assert.equal(keys(undefined), "abc");
  assert.equal(keys(null), "abc");
  assert.equal(keys("мусор"), "abc");
  assert.equal(keys([]), "abc");
});

test("сохранённый порядок применяется, новые блоки встают в конец, лишние ключи игнорируются", () => {
  assert.equal(keys(["c", "a"]), "cab");
  assert.equal(keys(["c", "zzz", "b", "a"]), "cba");
  assert.equal(keys([1, "b"]), "bac");
});

test("parseOrder оставляет только строки", () => {
  assert.deepEqual(parseOrder(["a", 5, null, "b"]), ["a", "b"]);
  assert.deepEqual(parseOrder("a"), []);
});

test("закреплённый «Персонаж» всегда первый: без порядка, с порядком и при порядке, где его нет", () => {
  assert.deepEqual(PINNED_FIRST, ["character"]);
  const all = [{ key: "a" }, { key: "b" }, { key: "character" }];
  const order = (saved: unknown) => applyOrder(all, saved).map((s) => s.key).join(",");
  assert.equal(order(undefined), "character,a,b");
  assert.equal(order(["b", "a"]), "character,b,a");
  assert.equal(order(["b", "character", "a"]), "character,b,a");
});
