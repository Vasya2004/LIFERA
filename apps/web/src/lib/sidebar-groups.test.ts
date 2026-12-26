import { describe, expect, it } from "vitest";
import { groupSections } from "./sidebar-groups";

const keys = (list: { key: string }[]) => list.map((i) => i.key);
const all = ["vaultera", "wishlist", "doit", "wealthera", "journal", "health", "goals", "achievements", "archive", "skills"].map((key) => ({ key }));

describe("группы боковой панели", () => {
  it("раскладывает разделы по группам в заданном порядке групп", () => {
    const groups = groupSections(all);
    expect(groups.map((g) => g.title)).toEqual(["Сегодня", "Тело и ум", "Жизнь"]);
    expect(keys(groups[0].items)).toEqual(["doit"]);
    expect(keys(groups[1].items)).toEqual(["health", "goals", "achievements", "skills"]);
    expect(keys(groups[2].items)).toEqual(["vaultera", "wishlist", "wealthera", "journal", "archive"]);
  });

  it("порядок внутри группы берётся из входного списка", () => {
    const reordered = [...all].reverse();
    const groups = groupSections(reordered);
    expect(keys(groups[1].items)).toEqual(["skills", "achievements", "goals", "health"]);
  });

  it("неизвестный раздел попадает в последнюю группу, пустые группы скрываются", () => {
    const groups = groupSections([{ key: "health" }, { key: "novoe" }]);
    expect(groups.map((g) => g.title)).toEqual(["Тело и ум", "Жизнь"]);
    expect(keys(groups[1].items)).toEqual(["novoe"]);
  });

  it("пустой список даёт пустой результат", () => {
    expect(groupSections([])).toEqual([]);
  });
});
