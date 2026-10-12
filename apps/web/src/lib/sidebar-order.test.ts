import { describe, expect, it } from "vitest";
import { PINNED_FIRST, applyOrder, parseOrder } from "./sidebar-order";

describe("sidebar order", () => {
  it("ignores malformed values", () => {
    expect(parseOrder(null)).toEqual([]);
    expect(parseOrder(["goals", 1, null, "health"])).toEqual(["goals", "health"]);
  });

  it("keeps new and unknown sections stable", () => {
    const sections = [{ key: "health" }, { key: "goals" }, { key: "skills" }];
    expect(applyOrder(sections, ["goals", "missing"])).toEqual([
      { key: "goals" },
      { key: "health" },
      { key: "skills" },
    ]);
  });

  it("keeps the pinned character section first", () => {
    expect(PINNED_FIRST).toEqual(["character"]);
    const all = [{ key: "a" }, { key: "b" }, { key: "character" }];
    const order = (saved: unknown) => applyOrder(all, saved).map((s) => s.key).join(",");
    expect(order(undefined)).toBe("character,a,b");
    expect(order(["b", "a"])).toBe("character,b,a");
    expect(order(["b", "character", "a"])).toBe("character,b,a");
  });
});
