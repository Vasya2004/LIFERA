import { describe, expect, it } from "vitest";
import { moveHabit, normalizeHabitOrder, sortHabits } from "./habit-order";

const rows = [
  { id: "a", sort_order: 20 },
  { id: "b", sort_order: 0 },
  { id: "c", sort_order: 10 },
];

describe("habit order", () => {
  it("sorts by stored order", () => {
    expect(sortHabits(rows).map((row) => row.id)).toEqual(["b", "c", "a"]);
  });

  it("moves one item without losing the rest", () => {
    expect(moveHabit(rows, 2, 0).map((row) => row.id)).toEqual(["c", "a", "b"]);
  });

  it("normalizes positions with stable gaps", () => {
    expect(normalizeHabitOrder(rows).map((row) => row.sort_order)).toEqual([0, 10, 20]);
  });
});
