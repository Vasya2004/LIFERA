import { describe, expect, it } from "vitest";
import { areaCaption, areaCounts } from "./area-counts";

describe("подписи областей", () => {
  it("считает записи и поля по областям", () => {
    const counts = areaCounts(
      ["a", "b", "c"],
      [{ life_area_id: "a" }, { life_area_id: "a" }, { life_area_id: "b" }, { life_area_id: "x" }],
      [{ life_area_id: "a" }],
    );
    expect(counts.get("a")).toEqual({ items: 2, fields: 1 });
    expect(counts.get("b")).toEqual({ items: 1, fields: 0 });
    expect(counts.get("c")).toEqual({ items: 0, fields: 0 });
    expect(counts.has("x")).toBe(false);
  });

  it("склоняет подпись", () => {
    expect(areaCaption({ items: 12, fields: 3 })).toBe("12 записей · 3 поля");
    expect(areaCaption({ items: 1, fields: 1 })).toBe("1 запись · 1 поле");
    expect(areaCaption({ items: 2, fields: 0 })).toBe("2 записи");
    expect(areaCaption({ items: 0, fields: 0 })).toBe("Пока пусто");
  });
});
