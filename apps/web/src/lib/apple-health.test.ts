import { describe, expect, it } from "vitest";
import { APPLE_METRICS, dedupeWorkouts, shouldAutoRefresh, workoutSignature, chunk, formatMetric, metricDef, metricRows, summarizeMetric, workoutRows } from "./apple-health";

describe("каталог", () => {
  it("ключи уникальны и подходят под ограничение таблицы", () => {
    const keys = APPLE_METRICS.map((m) => m.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(k).toMatch(/^[a-z][a-z0-9_]{0,47}$/);
  });

  it("известные показатели веб-версии на месте", () => {
    for (const k of ["steps", "sleep_hours", "resting_hr", "hrv", "weight", "body_fat", "active_kcal"]) expect(metricDef(k)).not.toBeNull();
  });
});

describe("пакеты", () => {
  it("отбрасывает мусор, остальное записывает с источником apple_health", () => {
    const rows = metricRows("u1", [
      { day: "2026-10-14", metric: "steps", value: 8123.4567891, unit: "count" },
      { day: "вчера", metric: "steps", value: 1 },
      { day: "2026-10-14", metric: "Bad Key", value: 1 },
      { day: "2026-10-14", metric: "hrv", value: Number.NaN },
    ]);
    expect(rows).toEqual([{ user_id: "u1", day: "2026-10-14", metric: "steps", value: 8123.457, unit: "count", source: "apple_health" }]);
  });

  it("тренировки: нужен внешний номер и длительность, пустые значения становятся null", () => {
    const rows = workoutRows("u1", [
      { external_id: "abc", performed_on: "2026-10-14", kind: "run", title: "Бег", duration_min: 31.5, distance_km: 5, kcal: 0, avg_hr: 150, max_hr: null },
      { external_id: "", performed_on: "2026-10-14", kind: "run", duration_min: 30 },
      { external_id: "x", performed_on: "2026-10-14", kind: "run", duration_min: 0 },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kcal: null, max_hr: null, avg_hr: 150, source: "apple_health", external_id: "abc" });
  });

  it("делит на части", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 3)).toEqual([]);
  });
});

describe("сводка", () => {
  const def = metricDef("steps")!;

  it("последнее значение, среднее за 30 дней и ряд с пропусками", () => {
    const s = summarizeMetric(def, [
      { day: "2026-10-12", value: 1000 },
      { day: "2026-10-14", value: 3000 },
      { day: "2026-01-01", value: 99999 },
    ], "2026-10-14");
    expect(s.latest).toEqual({ day: "2026-10-14", value: 3000 });
    expect(s.average30).toBe(2000);
    expect(s.series).toHaveLength(30);
    expect(s.series[29]).toBe(3000);
    expect(s.series[28]).toBeNull();
  });

  it("без данных пусто", () => {
    const s = summarizeMetric(def, [], "2026-10-14");
    expect(s.latest).toBeNull();
    expect(s.average30).toBeNull();
  });

  it("форматирует по числу знаков", () => {
    expect(formatMetric(metricDef("weight")!, 72.46)).toBe("72,5");
    expect(formatMetric(def, 8123)).toMatch(/8.?123/);
  });
});

describe("автообновление", () => {
  const now = Date.parse("2026-10-15T12:00:00Z");
  it("без первой ручной синхронизации не запускается", () => {
    expect(shouldAutoRefresh(null, now)).toBe(false);
  });
  it("обновляет, когда прошло больше 30 минут", () => {
    expect(shouldAutoRefresh("2026-10-15T11:00:00Z", now)).toBe(true);
    expect(shouldAutoRefresh("2026-10-15T11:50:00Z", now)).toBe(false);
    expect(shouldAutoRefresh("мусор", now)).toBe(false);
  });
});

describe("дубли тренировок", () => {
  const w = (external_id: string, minutes = 26.2) => ({ external_id, performed_on: "2026-09-29", kind: "walk", duration_min: minutes });

  it("подпись одна для одной тренировки из двух источников", () => {
    expect(workoutSignature(w("a", 26.2))).toBe(workoutSignature(w("b", 25.6)));
    expect(workoutSignature(w("a", 26))).not.toBe(workoutSignature(w("a", 40)));
  });

  it("повтор внутри пачки отбрасывается", () => {
    expect(dedupeWorkouts([w("a"), w("b")], []).map((x) => x.external_id)).toEqual(["a"]);
  });

  it("новая с другим номером и той же подписью, что уже сохранена, пропускается; та же с тем же номером обновляется", () => {
    const existing = [{ external_id: "a", performed_on: "2026-09-29", kind: "walk", duration_min: 26 }];
    expect(dedupeWorkouts([w("b")], existing)).toEqual([]);
    expect(dedupeWorkouts([w("a")], existing).map((x) => x.external_id)).toEqual(["a"]);
  });

  it("разные тренировки остаются", () => {
    expect(dedupeWorkouts([w("a", 26), w("b", 60)], []).map((x) => x.external_id)).toEqual(["a", "b"]);
  });
});
