import { describe, expect, it } from "vitest";
import { applyOrder, parseOrder } from "./sidebar-order";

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

  it("ignores keys of sections that no longer exist (the old pinned character section)", () => {
    const all = [{ key: "a" }, { key: "b" }];
    const order = (saved: unknown) => applyOrder(all, saved).map((s) => s.key).join(",");
    expect(order(["character", "b", "a"])).toBe("b,a");
    expect(order(undefined)).toBe("a,b");
  });
});
