import { describe, expect, it } from "vitest";
import { awardShape, DEFAULT_TIER, isTier, resolveEmblem, tierCounts, tierStyle } from "./medals";

describe("медали", () => {
  it("пустое или неизвестное значение даёт золото", () => {
    expect(tierStyle(null).key).toBe(DEFAULT_TIER);
    expect(tierStyle("wood").key).toBe(DEFAULT_TIER);
    expect(tierStyle("silver").key).toBe("silver");
    expect(isTier("ruby")).toBe(true);
    expect(isTier("x")).toBe(false);
  });

  it("эмблема: выбранная или по сфере", () => {
    expect(resolveEmblem("rocket", "health")).toBe("rocket");
    expect(resolveEmblem(null, "health")).toBe("heart");
    expect(resolveEmblem(undefined, "неизвестно")).toBe("trophy");
  });

  it("счёт по металлам от высшего к низшему, без пустых", () => {
    const rows = tierCounts([{ medal: "silver" }, { medal: null }, { medal: "gold" }, { medal: "silver" }]);
    expect(rows.map((r) => [r.tier.key, r.count])).toEqual([["gold", 2], ["silver", 2]]);
  });

  it("форма награды: неизвестная даёт медаль", () => {
    expect(awardShape("cup")).toBe("cup");
    expect(awardShape(null)).toBe("medal");
    expect(awardShape("box")).toBe("medal");
  });
});
