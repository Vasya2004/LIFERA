import { describe, expect, it } from "vitest";
import { parseHomeTheme } from "./useHomeTheme";

describe("тема главной", () => {
  it("принимает только известные значения, остальное считает «как на устройстве»", () => {
    expect(parseHomeTheme("light")).toBe("light");
    expect(parseHomeTheme("dark")).toBe("dark");
    expect(parseHomeTheme("auto")).toBe("auto");
    expect(parseHomeTheme(null)).toBe("auto");
    expect(parseHomeTheme("синяя")).toBe("auto");
  });
});
