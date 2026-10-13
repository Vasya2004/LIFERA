import { describe, expect, it } from "vitest";
import { archiveStats } from "./archive-stats";

const item = (o: Partial<{ type: string; status: string | null; finished_on: string | null; tags: string[] | null }>) => ({
  type: "book",
  status: null,
  finished_on: null,
  tags: [],
  ...o,
});

describe("сводка архива", () => {
  it("считает книги, прочитанное за год, подкасты, заметки и теги", () => {
    const stats = archiveStats(
      [
        item({ status: "in_progress", tags: ["привычки"] }),
        item({ status: "done", finished_on: "2026-06-14", tags: ["фокус", "привычки"] }),
        item({ status: "done", finished_on: "2025-12-31" }),
        item({ type: "podcast" }),
        item({ type: "note", tags: ["идеи"] }),
        item({ type: "knowledge", tags: null }),
      ],
      "2026-10-13",
    );
    expect(stats).toEqual({
      total: 6,
      books: 3,
      booksReading: 1,
      booksFinishedThisYear: 1,
      podcasts: 1,
      notesAndKnowledge: 2,
      tags: 3,
    });
  });

  it("пустой архив даёт нули", () => {
    expect(archiveStats([], "2026-10-13").total).toBe(0);
  });
});
