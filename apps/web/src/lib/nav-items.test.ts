import { describe, expect, it } from "vitest";
import { tabsForPath } from "./nav-items";

describe("вкладки раздела", () => {
  it("у «Впечатлений» и «Капитала» есть вкладки", () => {
    expect(tabsForPath("/vaultera/movies").map((t) => t.label)).toEqual(["Кино", "Игры", "Активности", "Вещи", "Путешествия"]);
    expect(tabsForPath("/wealthera/accounts/123").map((t) => t.label)).toEqual(["Дашборд", "Счета", "Портфель"]);
  });

  it("у остальных разделов вкладок нет", () => {
    for (const path of ["/character", "/health", "/goals", "/doit/dashboard", "/settings", "/"]) {
      expect(tabsForPath(path)).toEqual([]);
    }
  });
});
