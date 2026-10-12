import { describe, expect, it } from "vitest";
import { PAGE_MAX_WIDTH, managesOwnFrame, pageWidthFor } from "./page-layout";

describe("ширина страницы", () => {
  it("узкая для настроек, областей и персонажа", () => {
    for (const path of ["/settings", "/areas", "/areas/abc", "/character"]) expect(pageWidthFor(path)).toBe("narrow");
  });

  it("широкая для впечатлений и главной", () => {
    for (const path of ["/vaultera/movies", "/vaultera/travel", "/dashboard"]) expect(pageWidthFor(path)).toBe("wide");
  });

  it("обычная для остальных", () => {
    for (const path of ["/health", "/goals", "/achievements", "/skills", "/archive", "/wealthera/accounts"]) {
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

  it("«Привычки» сами управляют контейнером", () => {
    expect(managesOwnFrame("/doit/dashboard")).toBe(true);
    expect(managesOwnFrame("/health")).toBe(false);
  });
});
