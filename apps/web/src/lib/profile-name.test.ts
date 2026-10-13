import { describe, expect, it } from "vitest";
import { MAX_NAME_LENGTH, normalizeDisplayName } from "./profile-name";

describe("имя в профиле", () => {
  it("убирает лишние пробелы", () => {
    expect(normalizeDisplayName("  Вася   Данько ")).toBe("Вася Данько");
  });

  it("не принимает пустое и не строку", () => {
    expect(normalizeDisplayName("   ")).toBeNull();
    expect(normalizeDisplayName(null)).toBeNull();
    expect(normalizeDisplayName(42)).toBeNull();
  });

  it("обрезает длинное имя", () => {
    expect(normalizeDisplayName("а".repeat(100))).toHaveLength(MAX_NAME_LENGTH);
  });
});
