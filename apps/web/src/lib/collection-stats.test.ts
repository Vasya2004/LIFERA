import { describe, expect, it } from "vitest";
import { collectionStats, entriesWord, statsSubtitle } from "./collection-stats";

const entries = [
  { title: "А", rating: 9, watched_date: "2026-03-01" },
  { title: "Б", rating: 7, watched_date: "2025-12-31" },
  { title: "В", rating: null, watched_date: null },
];

describe("сводка коллекции", () => {
  it("считает записи, год, среднюю и лучшую оценку", () => {
    expect(collectionStats(entries, "watched_date", "2026-10-13")).toEqual({
      total: 3,
      thisYear: 1,
      averageRating: 8,
      best: { title: "А", rating: 9 },
    });
  });

  it("без оценок средней и лучшей нет", () => {
    const stats = collectionStats([{ title: "X" }], "watched_date", "2026-10-13");
    expect(stats.averageRating).toBeNull();
    expect(stats.best).toBeNull();
  });

  it("склоняет и собирает подпись", () => {
    expect([1, 2, 5, 11, 21, 128].map(entriesWord)).toEqual(["запись", "записи", "записей", "записей", "запись", "записей"]);
    expect(statsSubtitle(collectionStats(entries, "watched_date", "2026-10-13"))).toBe("3 записи · средняя оценка 8");
    expect(statsSubtitle(collectionStats([], "watched_date", "2026-10-13"))).toBe("Пока пусто");
  });
});
