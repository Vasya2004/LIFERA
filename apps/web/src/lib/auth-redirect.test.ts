import { describe, expect, it } from "vitest";
import { safeNext } from "./auth-redirect";

describe("переход после ссылки из письма", () => {
  it("пускает только на страницу нового пароля", () => {
    expect(safeNext("/reset-password")).toBe("/reset-password");
  });

  it("чужие и внешние адреса заменяет на главную", () => {
    expect(safeNext("https://evil.example")).toBe("/dashboard");
    expect(safeNext("//evil.example")).toBe("/dashboard");
    expect(safeNext("/settings")).toBe("/dashboard");
    expect(safeNext(null)).toBe("/dashboard");
  });
});
