// Сборка дневных итогов из записей Apple Health. Чистая логика без файлов и сети.
//
// Даты в выгрузке уже в местном времени человека ("2026-10-11 07:30:00 +0300"),
// поэтому день берётся из первых 10 символов строки, без пересчёта часовых поясов.

import { METRIC_UNITS } from "../catalog.js";

export type MetricOut = { day: string; metric: string; value: number; unit: string };
export type WorkoutOut = {
  performed_on: string;
  kind: string;
  title: string | null;
  duration_min: number;
  distance_km: number | null;
  kcal: number | null;
  avg_hr: number | null;
  max_hr: number | null;
  external_id: string;
};

export type Summary = {
  recordsSeen: number;
  workoutsSeen: number;
  skippedInvalid: number;
  skippedBeforeSince: number;
  skippedShortWorkouts: number;
  metricDays: Record<string, { days: number; first: string; last: string }>;
};

type Attrs = Record<string, string>;
type Interval = [number, number];

type DayAcc = {
  asleep: Interval[];
  deep: Interval[];
  rem: Interval[];
  restingHr: number[];
  hrv: number[];
  steps: Map<string, number>;
  activeKcal: Map<string, number>;
  weight?: { at: number; kg: number };
  bodyFat?: { at: number; pct: number };
  water: number;
  caffeine: number;
};

const T = "HKQuantityTypeIdentifier";
const SLEEP = "HKCategoryTypeIdentifierSleepAnalysis";

/** Допустимые значения: всё за пределами считается ошибкой данных и отбрасывается. */
const RANGE: Record<string, [number, number]> = {
  sleep_hours: [0.1, 24],
  sleep_deep_hours: [0, 24],
  sleep_rem_hours: [0, 24],
  resting_hr: [20, 200],
  hrv: [1, 500],
  steps: [0, 200000],
  active_kcal: [0, 20000],
  weight: [20, 400],
  body_fat: [1, 70],
  water_ml: [0, 20000],
  caffeine_mg: [0, 3000],
};

export function parseAppleDate(value: string | undefined): number {
  if (!value) return NaN;
  const iso = value.replace(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) ([+-]\d{2})(\d{2})$/, "$1T$2$3:$4");
  return Date.parse(iso);
}

export function dayOf(value: string | undefined): string | null {
  return value && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null;
}

export function addDays(day: string, delta: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

/**
 * День, к которому относится сегмент сна: день пробуждения. Сегменты, закончившиеся вечером
 * (с 18:00), относятся к следующему дню, иначе ночь со сменой фаз до полуночи разрезалась бы надвое.
 */
export function sleepDayOf(endDate: string | undefined): string | null {
  const day = dayOf(endDate);
  if (!day || !endDate) return null;
  const hour = Number(endDate.slice(11, 13));
  return Number.isFinite(hour) && hour >= 18 ? addDays(day, 1) : day;
}

export function unionMs(intervals: Interval[]): number {
  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
  let total = 0;
  let curStart = NaN;
  let curEnd = NaN;
  for (const [start, end] of sorted) {
    if (Number.isNaN(curStart)) {
      curStart = start;
      curEnd = end;
    } else if (start <= curEnd) {
      curEnd = Math.max(curEnd, end);
    } else {
      total += curEnd - curStart;
      curStart = start;
      curEnd = end;
    }
  }
  if (!Number.isNaN(curStart)) total += curEnd - curStart;
  return total;
}

function toKcal(value: number, unit: string | undefined): number {
  return unit === "kJ" ? value / 4.184 : value;
}

function toKg(value: number, unit: string | undefined): number {
  if (unit === "lb") return value * 0.45359237;
  if (unit === "g") return value / 1000;
  return value;
}

function toMl(value: number, unit: string | undefined): number {
  if (unit === "L") return value * 1000;
  if (unit === "fl_oz_us") return value * 29.5735;
  if (unit === "cup_us") return value * 236.588;
  return value;
}

function toMg(value: number, unit: string | undefined): number {
  if (unit === "g") return value * 1000;
  if (unit === "mcg") return value / 1000;
  return value;
}

function toMinutes(value: number, unit: string | undefined): number {
  if (unit === "sec") return value / 60;
  if (unit === "hr") return value * 60;
  return value;
}

function toKm(value: number, unit: string | undefined): number {
  if (unit === "mi") return value * 1.609344;
  if (unit === "m") return value / 1000;
  return value;
}

const WORKOUT_KIND: Record<string, string> = {
  HKWorkoutActivityTypeRunning: "run",
  HKWorkoutActivityTypeWalking: "walk",
  HKWorkoutActivityTypeHiking: "walk",
  HKWorkoutActivityTypeTraditionalStrengthTraining: "strength",
  HKWorkoutActivityTypeFunctionalStrengthTraining: "strength",
  HKWorkoutActivityTypeCycling: "cycling",
  HKWorkoutActivityTypeSwimming: "swim",
};

/** Читаемое название для вида, которого нет в нашем списке: "HKWorkoutActivityTypeYoga" → "Yoga". */
function titleFromActivity(type: string): string {
  return type
    .replace(/^HKWorkoutActivityType/, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2");
}

export type WorkoutStat = { type: string; sum?: string; average?: string; maximum?: string; unit?: string };

const round = (value: number, digits = 0) => {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
};

const num = (value: string | undefined): number | null => {
  if (value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

export class HealthAggregator {
  private days = new Map<string, DayAcc>();
  private workouts = new Map<string, WorkoutOut>();
  private seen = 0;
  private workoutsSeen = 0;
  private invalid = 0;
  private beforeSince = 0;
  private shortWorkouts = 0;

  /** Тренировки короче minWorkoutMinutes (случайные запуски на часах) не загружаются. */
  constructor(
    private readonly since: string | null = null,
    private readonly minWorkoutMinutes = 3,
  ) {}

  private day(day: string): DayAcc {
    let acc = this.days.get(day);
    if (!acc) {
      acc = {
        asleep: [],
        deep: [],
        rem: [],
        restingHr: [],
        hrv: [],
        steps: new Map(),
        activeKcal: new Map(),
        water: 0,
        caffeine: 0,
      };
      this.days.set(day, acc);
    }
    return acc;
  }

  private tooEarly(day: string): boolean {
    if (this.since && day < this.since) {
      this.beforeSince += 1;
      return true;
    }
    return false;
  }

  addRecord(attrs: Attrs): void {
    this.seen += 1;
    const type = attrs.type;
    if (!type) return;

    if (type === SLEEP) {
      this.addSleep(attrs);
      return;
    }
    if (!type.startsWith(T)) return;

    const quantity = type.slice(T.length);
    const handled = [
      "RestingHeartRate",
      "HeartRateVariabilitySDNN",
      "StepCount",
      "ActiveEnergyBurned",
      "BodyMass",
      "BodyFatPercentage",
      "DietaryWater",
      "DietaryCaffeine",
    ];
    if (!handled.includes(quantity)) return;

    const day = dayOf(attrs.startDate);
    const value = num(attrs.value);
    if (!day || value === null) {
      this.invalid += 1;
      return;
    }
    if (this.tooEarly(day)) return;

    const acc = this.day(day);
    const unit = attrs.unit;
    const source = attrs.sourceName ?? "unknown";
    const at = parseAppleDate(attrs.startDate);

    switch (quantity) {
      case "RestingHeartRate":
        acc.restingHr.push(value);
        break;
      case "HeartRateVariabilitySDNN":
        acc.hrv.push(value);
        break;
      case "StepCount":
        acc.steps.set(source, (acc.steps.get(source) ?? 0) + value);
        break;
      case "ActiveEnergyBurned":
        acc.activeKcal.set(source, (acc.activeKcal.get(source) ?? 0) + toKcal(value, unit));
        break;
      case "BodyMass":
        if (!acc.weight || at >= acc.weight.at) acc.weight = { at, kg: toKg(value, unit) };
        break;
      case "BodyFatPercentage": {
        const pct = value <= 1 ? value * 100 : value;
        if (!acc.bodyFat || at >= acc.bodyFat.at) acc.bodyFat = { at, pct };
        break;
      }
      case "DietaryWater":
        acc.water += toMl(value, unit);
        break;
      case "DietaryCaffeine":
        acc.caffeine += toMg(value, unit);
        break;
    }
  }

  private addSleep(attrs: Attrs): void {
    const value = attrs.value ?? "";
    // Только настоящий сон; "в постели" и "бодрствует" не считаются.
    if (!/Asleep/.test(value)) return;
    const day = sleepDayOf(attrs.endDate);
    const start = parseAppleDate(attrs.startDate);
    const end = parseAppleDate(attrs.endDate);
    if (!day || Number.isNaN(start) || Number.isNaN(end) || end <= start) {
      this.invalid += 1;
      return;
    }
    if (this.tooEarly(day)) return;

    const acc = this.day(day);
    acc.asleep.push([start, end]);
    if (/AsleepDeep/.test(value)) acc.deep.push([start, end]);
    if (/AsleepREM/.test(value)) acc.rem.push([start, end]);
  }

  addWorkout(attrs: Attrs, stats: WorkoutStat[]): void {
    this.workoutsSeen += 1;
    const type = attrs.workoutActivityType;
    const day = dayOf(attrs.startDate);
    const duration = num(attrs.duration);
    if (!type || !day || !attrs.startDate || duration === null) {
      this.invalid += 1;
      return;
    }
    if (this.tooEarly(day)) return;
    const minutes = toMinutes(duration, attrs.durationUnit);
    if (!(minutes > 0)) {
      this.invalid += 1;
      return;
    }
    if (minutes < this.minWorkoutMinutes) {
      this.shortWorkouts += 1;
      return;
    }

    const stat = (name: string) => stats.find((s) => s.type === `${T}${name}`);
    const distanceStat = ["DistanceWalkingRunning", "DistanceCycling", "DistanceSwimming"]
      .map(stat)
      .find((s) => s?.sum !== undefined);

    let distance: number | null = null;
    const attrDistance = num(attrs.totalDistance);
    if (attrDistance !== null) distance = toKm(attrDistance, attrs.totalDistanceUnit);
    else if (distanceStat) distance = toKm(Number(distanceStat.sum), distanceStat.unit);

    let kcal: number | null = null;
    const attrEnergy = num(attrs.totalEnergyBurned);
    const energyStat = stat("ActiveEnergyBurned");
    if (attrEnergy !== null) kcal = toKcal(attrEnergy, attrs.totalEnergyBurnedUnit);
    else if (energyStat?.sum !== undefined) kcal = toKcal(Number(energyStat.sum), energyStat.unit);

    const hr = stat("HeartRate");
    const avgHr = hr?.average !== undefined ? Number(hr.average) : null;
    const maxHr = hr?.maximum !== undefined ? Number(hr.maximum) : null;

    const kind = WORKOUT_KIND[type] ?? "other";
    const externalId = `${attrs.startDate}|${type}`;
    this.workouts.set(externalId, {
      performed_on: day,
      kind,
      title: kind === "other" ? titleFromActivity(type) : null,
      duration_min: round(minutes, 1),
      distance_km: distance !== null && distance >= 0 ? round(distance, 2) : null,
      kcal: kcal !== null && kcal >= 0 ? round(kcal) : null,
      avg_hr: avgHr !== null && avgHr > 0 ? round(avgHr) : null,
      max_hr: maxHr !== null && maxHr > 0 ? round(maxHr) : null,
      external_id: externalId,
    });
  }

  result(): { metrics: MetricOut[]; workouts: WorkoutOut[]; summary: Summary } {
    const metrics: MetricOut[] = [];
    const push = (day: string, metric: string, value: number | null) => {
      if (value === null || !Number.isFinite(value)) return;
      const range = RANGE[metric];
      if (range && (value < range[0] || value > range[1])) {
        this.invalid += 1;
        return;
      }
      metrics.push({ day, metric, value, unit: METRIC_UNITS[metric] ?? "" });
    };
    const mean = (values: number[]) => (values.length ? values.reduce((s, v) => s + v, 0) / values.length : null);
    const maxOf = (map: Map<string, number>) => (map.size ? Math.max(...map.values()) : null);

    for (const [day, acc] of [...this.days].sort(([a], [b]) => a.localeCompare(b))) {
      const hours = (intervals: Interval[]) => (intervals.length ? unionMs(intervals) / 3600000 : null);
      const sleep = hours(acc.asleep);
      push(day, "sleep_hours", sleep === null ? null : round(sleep, 2));
      const deep = hours(acc.deep);
      push(day, "sleep_deep_hours", deep === null ? null : round(deep, 2));
      const rem = hours(acc.rem);
      push(day, "sleep_rem_hours", rem === null ? null : round(rem, 2));
      const rhr = mean(acc.restingHr);
      push(day, "resting_hr", rhr === null ? null : round(rhr));
      const hrv = mean(acc.hrv);
      push(day, "hrv", hrv === null ? null : round(hrv, 1));
      const steps = maxOf(acc.steps);
      push(day, "steps", steps === null ? null : round(steps));
      const energy = maxOf(acc.activeKcal);
      push(day, "active_kcal", energy === null ? null : round(energy));
      push(day, "weight", acc.weight ? round(acc.weight.kg, 1) : null);
      push(day, "body_fat", acc.bodyFat ? round(acc.bodyFat.pct, 1) : null);
      push(day, "water_ml", acc.water > 0 ? round(acc.water) : null);
      push(day, "caffeine_mg", acc.caffeine > 0 ? round(acc.caffeine) : null);
    }

    const metricDays: Summary["metricDays"] = {};
    for (const m of metrics) {
      const entry = metricDays[m.metric];
      if (!entry) metricDays[m.metric] = { days: 1, first: m.day, last: m.day };
      else {
        entry.days += 1;
        if (m.day < entry.first) entry.first = m.day;
        if (m.day > entry.last) entry.last = m.day;
      }
    }

    return {
      metrics,
      workouts: [...this.workouts.values()].sort((a, b) => a.external_id.localeCompare(b.external_id)),
      summary: {
        recordsSeen: this.seen,
        workoutsSeen: this.workoutsSeen,
        skippedInvalid: this.invalid,
        skippedBeforeSince: this.beforeSince,
        skippedShortWorkouts: this.shortWorkouts,
        metricDays,
      },
    };
  }
}
