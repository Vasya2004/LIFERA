import { describe, expect, it } from "vitest";
import { PAGE_MAX_WIDTH, isHomePath, managesOwnFrame, pageWidthFor } from "./page-layout";

describe("ширина страницы", () => {
  it("узкая для настроек, областей и персонажа", () => {
    for (const path of ["/settings", "/areas", "/areas/abc"]) expect(pageWidthFor(path)).toBe("default");
  });

  it("широкая для впечатлений", () => {
    for (const path of ["/vaultera/movies", "/vaultera/travel"]) expect(pageWidthFor(path)).toBe("wide");
  });

  it("обычная для остальных", () => {
    for (const path of ["/doit/dashboard", "/health", "/goals", "/achievements", "/skills", "/journal", "/wishlist", "/archive", "/wealthera/accounts"]) {
      expect(pageWidthFor(path)).toBe("default");
    }
  });

  it("похожий префикс не считается узким", () => {
    expect(pageWidthFor("/areas-old")).toBe("default");
    expect(pageWidthFor("/settings-old")).toBe("default");
  });

  it("у каждой ширины есть класс", () => {
    expect(Object.keys(PAGE_MAX_WIDTH).sort()).toEqual(["default", "narrow", "wide"]);
  });

  it("главная сама рисует фон и контейнер", () => {
    expect(managesOwnFrame("/dashboard")).toBe(true);
    expect(managesOwnFrame("/dashboard/x")).toBe(false);
    expect(managesOwnFrame("/health")).toBe(false);
    expect(managesOwnFrame("/doit/habits/example-id")).toBe(true);
  });

  it("главная определяется точно", () => {
    expect(isHomePath("/dashboard")).toBe(true);
    expect(isHomePath("/dashboard/")).toBe(false);
    expect(isHomePath("/doit/dashboard")).toBe(true);
    expect(managesOwnFrame("/doit/dashboard")).toBe(true);
  });
});
