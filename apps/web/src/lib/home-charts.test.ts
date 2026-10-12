import { describe, expect, it } from "vitest";
import { areaPath, barFractions, gaugeTicks, linePoints, smoothPath, waveHeights } from "./home-charts";

describe("столбики", () => {
  it("доли от максимума, пустые — ноль", () => {
    expect(barFractions([10, 5, null, 0])).toEqual([1, 0.5, 0, 0]);
  });
  it("очень малое значение не исчезает", () => {
    expect(barFractions([100, 1])[1]).toBeCloseTo(0.12);
  });
  it("все пустые — все нули", () => {
    expect(barFractions([null, null])).toEqual([0, 0]);
  });
});

describe("линия", () => {
  it("растягивает ряд на высоту рамки и пропускает пустые", () => {
    const pts = linePoints([1, null, 3], 100, 50, 0);
    expect(pts).toHaveLength(2);
    expect(pts[0]).toEqual({ x: 0, y: 50 });
    expect(pts[1]).toEqual({ x: 100, y: 0 });
  });
  it("одинаковые значения — линия посередине", () => {
    expect(linePoints([5, 5, 5], 100, 40).every((p) => p.y === 20)).toBe(true);
  });
  it("нет данных — нет точек", () => {
    expect(linePoints([null, null], 100, 40)).toEqual([]);
  });
});

describe("кривые", () => {
  it("путь начинается с первой точки и содержит кривые", () => {
    const path = smoothPath([{ x: 0, y: 10 }, { x: 10, y: 0 }, { x: 20, y: 8 }]);
    expect(path.startsWith("M0.0 10.0")).toBe(true);
    expect(path.match(/C/g)).toHaveLength(2);
  });
  it("одна точка — только начало, нет точек — пусто", () => {
    expect(smoothPath([{ x: 1, y: 2 }])).toBe("M1.0 2.0");
    expect(smoothPath([])).toBe("");
  });
  it("область замкнута до низа", () => {
    expect(areaPath([{ x: 0, y: 5 }, { x: 10, y: 3 }], 20)).toMatch(/L10\.0 20 L0\.0 20 Z$/);
    expect(areaPath([{ x: 0, y: 5 }], 20)).toBe("");
  });
});

describe("шкала", () => {
  it("число делений и доля заполненных", () => {
    const ticks = gaugeTicks(10, 0.5, 50, 50, 40, 30);
    expect(ticks).toHaveLength(10);
    expect(ticks.filter((t) => t.on)).toHaveLength(5);
  });
  it("доля за пределами ограничивается", () => {
    expect(gaugeTicks(10, 2, 0, 0, 10, 5).every((t) => t.on)).toBe(true);
    expect(gaugeTicks(10, -1, 0, 0, 10, 5).some((t) => t.on)).toBe(false);
  });
  it("первое деление слева, последнее справа", () => {
    const ticks = gaugeTicks(5, 0, 50, 50, 40, 30);
    expect(ticks[0].x1).toBeCloseTo(10);
    expect(ticks[4].x1).toBeCloseTo(90);
  });
});

describe("волна", () => {
  it("минимум для пустых дней", () => {
    expect(waveHeights([0, 0])).toEqual([0.08, 0.08]);
    expect(waveHeights([10, 5])).toEqual([1, 0.5]);
  });
});
