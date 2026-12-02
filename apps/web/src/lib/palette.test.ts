import { describe, expect, it } from "vitest";
import { PALETTE_ENTRIES, filterEntries, isPaletteHotkey, normalize, safeLikeTerm, timelineHref } from "./palette";

describe("быстрый поиск", () => {
  it("пустой запрос показывает все записи, действия раньше переходов", () => {
    const all = filterEntries(PALETTE_ENTRIES, "  ");
    expect(all).toHaveLength(PALETTE_ENTRIES.length);
    expect(all[0].group).toBe("add");
  });

  it("находит по названию и ключевым словам, регистр и «ё» не важны", () => {
    expect(filterEntries(PALETTE_ENTRIES, "ЕДА").map((e) => e.id)).toContain("add-meal");
    expect(filterEntries(PALETTE_ENTRIES, "деньги").map((e) => e.id)).toEqual(["go-capital"]);
    expect(normalize("Ёлка")).toBe("елка");
  });

  it("все слова запроса должны совпасть, начало названия выше", () => {
    expect(filterEntries(PALETTE_ENTRIES, "добавить трен").map((e) => e.id)).toEqual(["add-workout"]);
    const result = filterEntries(PALETTE_ENTRIES, "сон");
    expect(result[0].id).toBe("add-sleep");
    expect(filterEntries(PALETTE_ENTRIES, "ничегонет")).toEqual([]);
  });

  it("адреса найденных записей и закрытые блоки", () => {
    expect(timelineHref({ module: "health", source_table: "workouts" })).toBe("/health");
    expect(timelineHref({ module: "vaultera", source_table: "travel_entries" })).toBe("/vaultera/travel");
    expect(timelineHref({ module: "goals", source_table: "achievements" })).toBe("/achievements");
    expect(timelineHref({ module: "wealthera", source_table: "wealthera_accounts" })).toBeNull();
    expect(timelineHref({ module: "archive", source_table: "archive_items" })).toBeNull();
    expect(timelineHref({ module: "journal", source_table: "events" })).toBe("/journal");
    expect(timelineHref({ module: "wishlist", source_table: "wishlist_items" })).toBe("/wishlist");
  });

  it("горячая клавиша: ⌘K и Ctrl+K, но не Shift и не Alt", () => {
    const base = { key: "k", metaKey: false, ctrlKey: false, altKey: false, shiftKey: false };
    expect(isPaletteHotkey({ ...base, metaKey: true })).toBe(true);
    expect(isPaletteHotkey({ ...base, ctrlKey: true, key: "K" })).toBe(true);
    expect(isPaletteHotkey(base)).toBe(false);
    expect(isPaletteHotkey({ ...base, ctrlKey: true, shiftKey: true })).toBe(false);
  });

  it("запрос для базы очищается от служебных знаков", () => {
    expect(safeLikeTerm("50%_(a),b")).toBe("50 a b");
  });
});
