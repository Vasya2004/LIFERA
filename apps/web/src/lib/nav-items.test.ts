import { describe, expect, it } from "vitest";
import { isTabActive, tabsForPath } from "./nav-items";

describe("вкладки раздела", () => {
  it("у «Впечатлений» и «Капитала» есть вкладки", () => {
    expect(tabsForPath("/vaultera/movies").map((t) => t.label)).toEqual(["Кино", "Игры", "Активности", "Вещи", "Путешествия"]);
    expect(tabsForPath("/wealthera/accounts/123").map((t) => t.label)).toEqual(["Дашборд", "Счета", "Портфель"]);
  });

  it("у «Областей жизни» вкладки: обзор и каждая область", () => {
    const areas = [
      { id: "a1", name: "Работа" },
      { id: "a2", name: "Семья" },
    ];
    expect(tabsForPath("/areas", areas).map((t) => t.label)).toEqual(["Обзор", "Работа", "Семья"]);
    expect(tabsForPath("/areas/a2", areas).map((t) => t.href)).toEqual(["/areas", "/areas/a1", "/areas/a2"]);
    expect(tabsForPath("/areas")).toHaveLength(1);
  });

  it("у остальных разделов вкладок нет", () => {
    for (const path of ["/character", "/health", "/goals", "/doit/dashboard", "/settings", "/", "/areas-old"]) {
      expect(tabsForPath(path)).toEqual([]);
    }
  });
});

describe("активная вкладка", () => {
  it("обзор областей горит только на /areas", () => {
    expect(isTabActive("/areas", "/areas")).toBe(true);
    expect(isTabActive("/areas/a1", "/areas")).toBe(false);
    expect(isTabActive("/areas/a1", "/areas/a1")).toBe(true);
  });

  it("вложенная страница подсвечивает свою вкладку", () => {
    expect(isTabActive("/wealthera/accounts/123", "/wealthera/accounts")).toBe(true);
    expect(isTabActive("/wealthera/accounts/123", "/wealthera/portfolio")).toBe(false);
    expect(isTabActive("/vaultera/games", "/vaultera/movies")).toBe(false);
  });
});
