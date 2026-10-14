import { describe, expect, it } from "vitest";
import { countWords, journalStats, promptForDate, recentDays, shiftISO } from "./journal-insights";

const entry = (occurred_on: string, body = "одна мысль") => ({ id: occurred_on, occurred_on, title: null, body, mood: null });

describe("дневник", () => {
  it("считает серию с сегодняшнего или вчерашнего дня", () => {
    expect(journalStats([entry("2026-10-14"), entry("2026-10-13")], "2026-10-14").streak).toBe(2);
    expect(journalStats([entry("2026-10-13"), entry("2026-10-12")], "2026-10-14").streak).toBe(2);
    expect(journalStats([entry("2026-10-12")], "2026-10-14").streak).toBe(0);
  });

  it("считает месяц и слова", () => {
    const stats = journalStats([entry("2026-10-14", "раз два три"), entry("2026-09-30", "ещё два")], "2026-10-14");
    expect(stats).toMatchObject({ total: 2, thisMonth: 1, words: 5 });
    expect(countWords("  ")).toBe(0);
  });

  it("строит устойчивую неделю и подсказку", () => {
    expect(recentDays("2026-10-14", 3)).toEqual(["2026-10-12", "2026-10-13", "2026-10-14"]);
    expect(shiftISO("2026-03-01", -1)).toBe("2026-02-28");
    expect(promptForDate("2026-10-14")).toBe(promptForDate("2026-10-14"));
  });
});
