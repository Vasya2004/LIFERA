import assert from "node:assert/strict";
import { test } from "node:test";
import { HealthAggregator, addDays, parseAppleDate, sleepDayOf, unionMs } from "./aggregate.js";

const Q = "HKQuantityTypeIdentifier";
const sleep = (value: string, start: string, end: string) => ({
  type: "HKCategoryTypeIdentifierSleepAnalysis",
  value: `HKCategoryValueSleepAnalysis${value}`,
  startDate: start,
  endDate: end,
});
const metric = (aggregator: HealthAggregator, name: string, day: string) =>
  aggregator.result().metrics.find((m) => m.metric === name && m.day === day);

test("parseAppleDate понимает формат Apple с часовым поясом", () => {
  assert.equal(parseAppleDate("2026-10-11 07:30:00 +0300"), Date.parse("2026-10-11T07:30:00+03:00"));
  assert.ok(Number.isNaN(parseAppleDate("мусор")));
  assert.ok(Number.isNaN(parseAppleDate(undefined)));
});

test("unionMs не считает пересечения дважды", () => {
  assert.equal(unionMs([[0, 10], [5, 15], [20, 30]]), 25);
  assert.equal(unionMs([[0, 10], [0, 10]]), 10);
  assert.equal(unionMs([]), 0);
});

test("день сна: вечерний конец сегмента относится к следующему дню", () => {
  assert.equal(sleepDayOf("2026-10-10 23:40:00 +0300"), "2026-10-11");
  assert.equal(sleepDayOf("2026-10-11 02:10:00 +0300"), "2026-10-11");
  assert.equal(sleepDayOf("2026-10-11 17:59:00 +0300"), "2026-10-11");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});

test("сон: ночь со сменой фаз до полуночи считается одной ночью, часы и телефон не складываются", () => {
  const a = new HealthAggregator();
  // Часы: Core 23:00-23:40 (заканчивается ДО полуночи), Core 23:40-02:00, Deep 02:00-03:00, REM 03:00-04:00, Core 04:00-06:30
  a.addRecord(sleep("AsleepCore", "2026-10-10 23:00:00 +0300", "2026-10-10 23:40:00 +0300"));
  a.addRecord(sleep("AsleepCore", "2026-10-10 23:40:00 +0300", "2026-10-11 02:00:00 +0300"));
  a.addRecord(sleep("AsleepDeep", "2026-10-11 02:00:00 +0300", "2026-10-11 03:00:00 +0300"));
  a.addRecord(sleep("AsleepREM", "2026-10-11 03:00:00 +0300", "2026-10-11 04:00:00 +0300"));
  a.addRecord(sleep("AsleepCore", "2026-10-11 04:00:00 +0300", "2026-10-11 06:30:00 +0300"));
  // Телефон дублирует ту же ночь
  a.addRecord(sleep("Asleep", "2026-10-10 23:15:00 +0300", "2026-10-11 06:45:00 +0300"));
  // «В постели» и «бодрствует» не считаются сном
  a.addRecord(sleep("InBed", "2026-10-10 22:30:00 +0300", "2026-10-11 07:00:00 +0300"));
  a.addRecord(sleep("Awake", "2026-10-11 06:30:00 +0300", "2026-10-11 06:50:00 +0300"));

  assert.equal(metric(a, "sleep_hours", "2026-10-11")?.value, 7.75);
  assert.equal(metric(a, "sleep_deep_hours", "2026-10-11")?.value, 1);
  assert.equal(metric(a, "sleep_rem_hours", "2026-10-11")?.value, 1);
  assert.equal(metric(a, "sleep_hours", "2026-10-10"), undefined);
});

test("шаги и калории: берётся один источник с наибольшей суммой, а не сумма источников", () => {
  const a = new HealthAggregator();
  const step = (source: string, value: string) =>
    a.addRecord({ type: `${Q}StepCount`, sourceName: source, value, startDate: "2026-10-11 09:00:00 +0300" });
  step("Apple Watch", "3000");
  step("Apple Watch", "2000");
  step("iPhone", "4200");
  a.addRecord({ type: `${Q}ActiveEnergyBurned`, sourceName: "Apple Watch", unit: "kcal", value: "300", startDate: "2026-10-11 10:00:00 +0300" });
  a.addRecord({ type: `${Q}ActiveEnergyBurned`, sourceName: "Apple Watch", unit: "kJ", value: "418.4", startDate: "2026-10-11 11:00:00 +0300" });
  assert.equal(metric(a, "steps", "2026-10-11")?.value, 5000);
  assert.equal(metric(a, "active_kcal", "2026-10-11")?.value, 400);
});

test("пульс покоя и вариабельность усредняются за день", () => {
  const a = new HealthAggregator();
  for (const v of ["54", "56"]) a.addRecord({ type: `${Q}RestingHeartRate`, value: v, startDate: "2026-10-11 08:00:00 +0300" });
  for (const v of ["40", "50", "60"]) a.addRecord({ type: `${Q}HeartRateVariabilitySDNN`, value: v, startDate: "2026-10-11 03:00:00 +0300" });
  assert.equal(metric(a, "resting_hr", "2026-10-11")?.value, 55);
  assert.equal(metric(a, "hrv", "2026-10-11")?.value, 50);
});

test("вес и жир: единицы переводятся, берётся последнее за день", () => {
  const a = new HealthAggregator();
  a.addRecord({ type: `${Q}BodyMass`, unit: "lb", value: "180", startDate: "2026-10-11 07:00:00 +0300" });
  a.addRecord({ type: `${Q}BodyMass`, unit: "kg", value: "79.9", startDate: "2026-10-11 20:00:00 +0300" });
  a.addRecord({ type: `${Q}BodyFatPercentage`, unit: "%", value: "0.213", startDate: "2026-10-11 07:00:00 +0300" });
  assert.equal(metric(a, "weight", "2026-10-11")?.value, 79.9);
  assert.equal(metric(a, "body_fat", "2026-10-11")?.value, 21.3);

  const b = new HealthAggregator();
  b.addRecord({ type: `${Q}BodyMass`, unit: "lb", value: "176", startDate: "2026-10-11 07:00:00 +0300" });
  assert.equal(metric(b, "weight", "2026-10-11")?.value, 79.8);
});

test("вода и кофеин суммируются в мл и мг", () => {
  const a = new HealthAggregator();
  a.addRecord({ type: `${Q}DietaryWater`, unit: "L", value: "0.5", startDate: "2026-10-11 09:00:00 +0300" });
  a.addRecord({ type: `${Q}DietaryWater`, unit: "mL", value: "250", startDate: "2026-10-11 12:00:00 +0300" });
  a.addRecord({ type: `${Q}DietaryCaffeine`, unit: "mg", value: "95", startDate: "2026-10-11 09:30:00 +0300" });
  assert.equal(metric(a, "water_ml", "2026-10-11")?.value, 750);
  assert.equal(metric(a, "caffeine_mg", "2026-10-11")?.value, 95);
});

test("невероятные значения отбрасываются и считаются", () => {
  const a = new HealthAggregator();
  a.addRecord({ type: `${Q}BodyMass`, unit: "kg", value: "5", startDate: "2026-10-11 07:00:00 +0300" });
  a.addRecord({ type: `${Q}RestingHeartRate`, value: "300", startDate: "2026-10-11 07:00:00 +0300" });
  a.addRecord({ type: `${Q}StepCount`, value: "abc", startDate: "2026-10-11 07:00:00 +0300" });
  const { metrics, summary } = a.result();
  assert.equal(metrics.length, 0);
  assert.equal(summary.skippedInvalid, 3);
});

test("ненужные типы записей (например, пульс в течение дня) игнорируются", () => {
  const a = new HealthAggregator();
  a.addRecord({ type: `${Q}HeartRate`, value: "70", startDate: "2026-10-11 07:00:00 +0300" });
  a.addRecord({ type: "HKCategoryTypeIdentifierMindfulSession", startDate: "2026-10-11 07:00:00 +0300" });
  assert.equal(a.result().metrics.length, 0);
  assert.equal(a.result().summary.recordsSeen, 2);
});

test("--since отсекает старые дни", () => {
  const a = new HealthAggregator("2026-10-05");
  a.addRecord({ type: `${Q}StepCount`, value: "100", startDate: "2026-10-04 12:00:00 +0300" });
  a.addRecord({ type: `${Q}StepCount`, value: "200", startDate: "2026-10-05 12:00:00 +0300" });
  const { metrics, summary } = a.result();
  assert.deepEqual(metrics.map((m) => [m.day, m.value]), [["2026-10-05", 200]]);
  assert.equal(summary.skippedBeforeSince, 1);
});

test("тренировка: бег с атрибутами в км и ккал", () => {
  const a = new HealthAggregator();
  a.addWorkout(
    {
      workoutActivityType: "HKWorkoutActivityTypeRunning",
      duration: "35.5", durationUnit: "min",
      totalDistance: "5.2", totalDistanceUnit: "km",
      totalEnergyBurned: "410", totalEnergyBurnedUnit: "kcal",
      startDate: "2026-10-11 07:00:00 +0300",
    },
    [{ type: `${Q}HeartRate`, average: "152.4", maximum: "178", unit: "count/min" }],
  );
  const [w] = a.result().workouts;
  assert.deepEqual(w, {
    performed_on: "2026-10-11", kind: "run", title: null, duration_min: 35.5, distance_km: 5.2,
    kcal: 410, avg_hr: 152, max_hr: 178, external_id: "2026-10-11 07:00:00 +0300|HKWorkoutActivityTypeRunning",
  });
});

test("тренировка: новая выгрузка без атрибутов берёт данные из статистики, мили и секунды переводятся", () => {
  const a = new HealthAggregator();
  a.addWorkout(
    { workoutActivityType: "HKWorkoutActivityTypeWalking", duration: "1800", durationUnit: "sec", startDate: "2026-10-11 18:00:00 +0300" },
    [
      { type: `${Q}DistanceWalkingRunning`, sum: "2", unit: "mi" },
      { type: `${Q}ActiveEnergyBurned`, sum: "836.8", unit: "kJ" },
    ],
  );
  const [w] = a.result().workouts;
  assert.equal(w?.kind, "walk");
  assert.equal(w?.duration_min, 30);
  assert.equal(w?.distance_km, 3.22);
  assert.equal(w?.kcal, 200);
  assert.equal(w?.avg_hr, null);
});

test("тренировка: силовая, неизвестный вид получает название, дубли и нулевая длительность отбрасываются", () => {
  const a = new HealthAggregator();
  const base = { duration: "55", durationUnit: "min" };
  a.addWorkout({ ...base, workoutActivityType: "HKWorkoutActivityTypeTraditionalStrengthTraining", startDate: "2026-10-09 19:00:00 +0300" }, []);
  a.addWorkout({ ...base, workoutActivityType: "HKWorkoutActivityTypeYoga", startDate: "2026-10-10 08:00:00 +0300" }, []);
  a.addWorkout({ ...base, workoutActivityType: "HKWorkoutActivityTypeYoga", startDate: "2026-10-10 08:00:00 +0300" }, []);
  a.addWorkout({ workoutActivityType: "HKWorkoutActivityTypeCycling", duration: "0", durationUnit: "min", startDate: "2026-10-11 08:00:00 +0300" }, []);
  a.addWorkout({ workoutActivityType: "HKWorkoutActivityTypeHighIntensityIntervalTraining", duration: "20", durationUnit: "min", startDate: "2026-10-12 08:00:00 +0300" }, []);
  const { workouts, summary } = a.result();
  assert.equal(workouts.length, 3);
  assert.deepEqual(workouts.map((w) => [w.kind, w.title]), [["strength", null], ["other", "Yoga"], ["other", "High Intensity Interval Training"]]);
  assert.equal(summary.skippedInvalid, 1);
});

test("короткие тренировки пропускаются по порогу и считаются отдельно", () => {
  const make = (min?: number) => {
    const a = min === undefined ? new HealthAggregator() : new HealthAggregator(null, min);
    const w = (start: string, minutes: string) =>
      a.addWorkout({ workoutActivityType: "HKWorkoutActivityTypeRunning", duration: minutes, durationUnit: "min", startDate: start }, []);
    w("2026-10-10 08:00:00 +0300", "0.4");
    w("2026-10-10 09:00:00 +0300", "2.9");
    w("2026-10-10 10:00:00 +0300", "3");
    w("2026-10-10 11:00:00 +0300", "45");
    return a.result();
  };
  const byDefault = make();
  assert.deepEqual(byDefault.workouts.map((w) => w.duration_min), [3, 45]);
  assert.equal(byDefault.summary.skippedShortWorkouts, 2);
  assert.equal(byDefault.summary.skippedInvalid, 0);
  assert.equal(make(0).workouts.length, 4);
  assert.equal(make(10).workouts.length, 1);
});
