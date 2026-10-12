// Геометрия графиков главной: чистые функции, SVG рисуется в компонентах.

export type Point = { x: number; y: number };

/** Столбики: значения → доли высоты 0..1 от максимума. Нет значения — 0, ненулевое не ниже minFraction. */
export function barFractions(values: readonly (number | null)[], minFraction = 0.12): number[] {
  const max = Math.max(0, ...values.map((v) => v ?? 0));
  if (max === 0) return values.map(() => 0);
  return values.map((v) => (v == null || v <= 0 ? 0 : Math.max(minFraction, v / max)));
}

/**
 * Точки линии в рамке width×height. Значения без данных (null) пропускаются.
 * Минимум и максимум ряда растягиваются на всю высоту с полями pad.
 */
export function linePoints(values: readonly (number | null)[], width: number, height: number, pad = 4): Point[] {
  const known = values.map((v, i) => ({ v, i })).filter((p): p is { v: number; i: number } => p.v !== null);
  if (known.length === 0) return [];
  const lo = Math.min(...known.map((p) => p.v));
  const hi = Math.max(...known.map((p) => p.v));
  const span = hi - lo || 1;
  const step = values.length > 1 ? width / (values.length - 1) : 0;
  return known.map(({ v, i }) => ({
    x: values.length > 1 ? i * step : width / 2,
    y: hi === lo ? height / 2 : pad + (1 - (v - lo) / span) * (height - pad * 2),
  }));
}

/** Плавная кривая через точки (Catmull-Rom → кубические кривые Безье). */
export function smoothPath(points: readonly Point[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  const f = (n: number) => n.toFixed(1);
  let d = `M${f(points[0].x)} ${f(points[0].y)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${f(c1.x)} ${f(c1.y)} ${f(c2.x)} ${f(c2.y)} ${f(p2.x)} ${f(p2.y)}`;
  }
  return d;
}

/** Замкнутая область под кривой до нижней границы рамки. */
export function areaPath(points: readonly Point[], height: number): string {
  if (points.length < 2) return "";
  const first = points[0];
  const last = points[points.length - 1];
  return `${smoothPath(points)} L${last.x.toFixed(1)} ${height} L${first.x.toFixed(1)} ${height} Z`;
}

export type Tick = { x1: number; y1: number; x2: number; y2: number; on: boolean; long: boolean };

/** Деления полукруглой шкалы слева направо; заполнено round(count × fraction) делений. */
export function gaugeTicks(count: number, fraction: number, cx: number, cy: number, outer: number, inner: number, longEvery = 4): Tick[] {
  const clamped = Math.min(1, Math.max(0, fraction));
  const filled = Math.round(count * clamped);
  return Array.from({ length: count }, (_, i) => {
    const angle = Math.PI * (1 - i / Math.max(1, count - 1));
    const long = i % longEvery === 0;
    const r2 = long ? inner - 4 : inner;
    return {
      x1: cx + outer * Math.cos(angle),
      y1: cy - outer * Math.sin(angle),
      x2: cx + r2 * Math.cos(angle),
      y2: cy - r2 * Math.sin(angle),
      on: i < filled,
      long,
    };
  });
}

/** Высоты полос «волны» из ряда значений: пустые дни дают тонкую полоску. */
export function waveHeights(values: readonly number[], min = 0.08): number[] {
  const max = Math.max(0, ...values);
  if (max === 0) return values.map(() => min);
  return values.map((v) => Math.max(min, v / max));
}
