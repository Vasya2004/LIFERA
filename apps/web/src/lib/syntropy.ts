import { metricDef, type IncomingMetric, type IncomingWorkout } from "./apple-health";

type JsonObject = Record<string, unknown>;
type Interval = [number, number];
type SyncMetric = IncomingMetric & { unit: string };
export type SyntropyWorkout = IncomingWorkout & {
  started_at: string;
  ended_at: string;
  legacy_external_id?: string;
};

export type SyntropyBatch = {
  metrics: SyncMetric[];
  workouts: SyntropyWorkout[];
  ignoredTypes: string[];
};

// The exporter is configured to send complete daily aggregates for quantities.
// Its different data groups are normalized to LIFERA's existing Apple Health keys.
const METRIC_NAMES: Record<string, string> = {
  stepcount: "steps", steps: "steps",
  distancewalkingrunning: "distance_km", walkingrunningdistance: "distance_km",
  distancecycling: "cycling_km", cyclingdistance: "cycling_km",
  flightsclimbed: "flights", activeenergyburned: "active_kcal", activeenergy: "active_kcal",
  basalenergyburned: "basal_kcal", basalenergy: "basal_kcal",
  appleexercisetime: "exercise_min", exercisetime: "exercise_min",
  applestandtime: "stand_min", standtime: "stand_min", timeindaylight: "daylight_min",
  mindfulsession: "mindful_min", mindfulminutes: "mindful_min",
  restingheartrate: "resting_hr", heartrate: "hr_avg", walkingheartrateaverage: "walking_hr",
  heartratevariabilitysdnn: "hrv", heartratevariability: "hrv",
  heartraterecoveryoneminute: "hr_recovery", vo2max: "vo2max",
  applesleepingwristtemperature: "wrist_temp",
  bodymass: "weight", weightbodymass: "weight", bodyfatpercentage: "body_fat", leanbodymass: "lean_mass",
  bodymassindex: "bmi", height: "height",
  oxygensaturation: "spo2", bloodoxygensaturation: "spo2", respiratoryrate: "resp_rate", bodytemperature: "body_temp",
  bloodpressuresystolic: "bp_sys", bloodpressurediastolic: "bp_dia", bloodglucose: "glucose",
  walkingspeed: "walking_speed", walkingsteplength: "step_length",
  walkingasymmetrypercentage: "walking_asymmetry", walkingdoublesupportpercentage: "double_support",
  applewalkingsteadiness: "walking_steadiness", sixminutewalktestdistance: "six_min_walk",
  sixminutewalkingtestdistance: "six_min_walk",
  sleepingbreathingdisturbances: "sleep_breathing_disturbances",
  dietaryenergyconsumed: "dietary_kcal", dietaryprotein: "protein_g",
  dietaryfattotal: "fat_g", dietarycarbohydrates: "carbs_g", dietarywater: "water_ml",
  dietarycaffeine: "caffeine_mg", headphoneaudioexposure: "headphone_db",
  environmentalaudioexposure: "environment_db",
};

function object(value: unknown): JsonObject | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as JsonObject : null;
}

function first(row: JsonObject, ...keys: string[]): unknown {
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== null) return row[key];
  }
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function number(value: unknown): number | null {
  if (typeof value === "string" && /^[-+]?\d+(?:\.\d+)?(?:e[-+]?\d+)?$/i.test(value.trim())) value = Number(value);
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function normalized(value: string) {
  return value.replace(/^HK(?:QuantityTypeIdentifier|CategoryTypeIdentifier|WorkoutActivityType)/i, "")
    .replace(/[^a-z0-9]/gi, "").toLowerCase();
}

function metricKey(name: string): string | null {
  return metricDef(name)?.key ?? METRIC_NAMES[normalized(name)] ?? null;
}

function validDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function dateTime(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const iso = value.replace(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) ([+-]\d{2}):?(\d{2})$/, "$1T$2$3:$4");
  if (!/T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso)) return null;
  const date = new Date(iso);
  return Number.isFinite(date.getTime()) ? date : null;
}

function localDay(value: unknown, timeZone: string): string {
  if (typeof value === "string" && validDay(value)) return value;
  const date = dateTime(value);
  if (!date) throw new Error("Missing or invalid date");
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const component = (type: string) => parts.find(part => part.type === type)?.value;
  return `${component("year")}-${component("month")}-${component("day")}`;
}

// Syntropy's grouped export uses local day labels with a midnight timestamp.
// The original calendar date must survive travel and later timezone changes.
function dailyDate(value: unknown, timeZone: string): string {
  if (typeof value === "string" && validDay(value.slice(0, 10)) &&
      (/^\d{4}-\d{2}-\d{2}$/.test(value) || /^\d{4}-\d{2}-\d{2}[T ]00:00:00/.test(value))) {
    return value.slice(0, 10);
  }
  return localDay(value, timeZone);
}

function nextDay(day: string) {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

function unitName(value: unknown) {
  return typeof value === "string" ? value.trim().toLowerCase().replace(/\s+/g, "") : "";
}

function convert(value: number, unit: unknown, key: string): number {
  const expected = metricDef(key)!.unit;
  // A native LIFERA unit already has the desired scale.
  if (unit === expected) return value;
  const u = unitName(unit);
  const scale = (units: Record<string, number>) => {
    if (!(u in units)) throw new Error(`Unsupported unit for ${key}`);
    return value * units[u];
  };
  if (expected === "шт" || expected === "") return scale({ "": 1, count: 1, counts: 1, steps: 1, flights: 1, "1": 1 });
  if (expected === "ккал") return scale({ kcal: 1, cal: 0.001, kj: 1 / 4.184 });
  if (expected === "мин") return scale({ min: 1, minute: 1, minutes: 1, s: 1 / 60, sec: 1 / 60, seconds: 1 / 60, h: 60, hr: 60, hours: 60 });
  if (expected === "ч") return scale({ h: 1, hr: 1, hour: 1, hours: 1, min: 1 / 60, minutes: 1 / 60, s: 1 / 3600, sec: 1 / 3600, seconds: 1 / 3600 });
  if (expected === "км" || expected === "см" || expected === "м") {
    const metres = scale({ m: 1, meter: 1, meters: 1, km: 1000, mi: 1609.344, miles: 1609.344, cm: 0.01, ft: 0.3048, in: 0.0254 });
    return expected === "км" ? metres / 1000 : expected === "см" ? metres * 100 : metres;
  }
  if (expected === "кг") return scale({ kg: 1, g: 0.001, lb: 0.45359237, lbs: 0.45359237 });
  if (expected === "г") return scale({ g: 1, kg: 1000, mg: 0.001 });
  if (expected === "мг") return scale({ mg: 1, g: 1000, mcg: 0.001, "µg": 0.001 });
  if (expected === "мл") return scale({ ml: 1, l: 1000, "fl_oz_us": 29.5735295625, floz: 29.5735295625 });
  if (expected === "мс") return scale({ ms: 1, msec: 1, milliseconds: 1, s: 1000, sec: 1000 });
  if (expected === "%") return scale({ "%": 1, percent: 1, fraction: 100 });
  if (expected === "уд/мин" || expected === "вдохов/мин") return scale({ bpm: 1, rpm: 1, "count/min": 1, "1/min": 1, "bpm/min": 1, "beats/min": 1, "breaths/min": 1 });
  if (expected === "°C") {
    if (u === "°f" || u === "degf" || u === "fahrenheit") return (value - 32) * 5 / 9;
    return scale({ "°c": 1, degc: 1, celsius: 1, c: 1 });
  }
  if (expected === "км/ч") return scale({ "km/h": 1, kph: 1, "m/s": 3.6, mph: 1.609344 });
  if (expected === "мм рт. ст.") return scale({ mmhg: 1, kpa: 7.50061683 });
  if (expected === "ммоль/л") return scale({ "mmol/l": 1, "mg/dl": 0.0555 });
  if (expected === "мл/кг·мин") return scale({ "ml/kg/min": 1, "ml/(kg*min)": 1, "ml/(kg·min)": 1, "ml/kg/minute": 1 });
  if (expected === "ккал/кг·ч") return scale({ "kcal/(kg·hr)": 1, "kcal/kg/hr": 1 });
  if (expected === "Вт") return scale({ w: 1, watt: 1, watts: 1 });
  if (expected === "дБ") return scale({ db: 1, dba: 1, dbaspl: 1, "db(a)": 1 });
  throw new Error(`Unsupported unit for ${key}`);
}

function valueFor(row: JsonObject, key: string): unknown {
  // HealthKit sums cumulative quantities and averages rates; a daily export's
  // explicit aggregate is preferred to generic value/quantity fields.
  const sums = ["steps", "distance_km", "cycling_km", "flights", "active_kcal", "basal_kcal", "exercise_min",
    "stand_min", "daylight_min", "mindful_min", "dietary_kcal", "protein_g", "fat_g", "carbs_g", "water_ml", "caffeine_mg"];
  const latest = ["weight", "body_fat", "lean_mass", "height", "bmi", "six_min_walk"];
  const preferred = sums.includes(key) ? ["sum", "total", "Sum"] : latest.includes(key) ? ["last", "latest", "Last"] : ["average", "avg", "Avg", "mean"];
  return first(row, ...preferred, "value", "qty", "quantity");
}

function metricRow(row: JsonObject, key: string, defaultUnit: unknown, timeZone: string): SyncMetric | null {
  const value = number(valueFor(row, key));
  if (value === null) throw new Error(`Missing daily value for ${key}`);
  const date = first(row, "day", "date", "startDate", "start_date", "start", "timestamp");
  const start = dateTime(first(row, "startDate", "start_date", "start"));
  const end = dateTime(first(row, "endDate", "end_date", "end"));
  if (start && end && (end.getTime() - start.getTime() < 23 * 3600000 || end.getTime() - start.getTime() > 25 * 3600000)) {
    throw new Error("Quantity metrics must be grouped by day");
  }
  const normalizedValue = convert(value, first(row, "unit", "units") ?? defaultUnit, key);
  if (!Number.isFinite(normalizedValue) || Math.abs(normalizedValue) >= 1e9) throw new Error(`Invalid daily value for ${key}`);
  // An unset body measurement can be exported as zero. Preserve existing
  // measured values instead of overwriting them with the placeholder.
  if (normalizedValue === 0 && ["body_fat", "weight", "height", "bmi"].includes(key)) return null;
  return { day: dailyDate(date, timeZone), metric: key, value: Math.round(normalizedValue * 1000) / 1000, unit: metricDef(key)!.unit };
}

function sleepStage(row: JsonObject) {
  const raw = first(row, "stage", "value", "category", "sleepStage", "sleep_stage");
  const stages = ["inbed", "asleep", "awake", "core", "deep", "rem"];
  const numeric = number(raw);
  if (numeric !== null && Number.isInteger(numeric)) return stages[numeric];
  const value = text(raw);
  if (!value) return null;
  const name = normalized(value).replace(/^hkcategoryvaluesleepanalysis/, "").replace(/^asleep/, "");
  return name === "" || name === "unspecified" || name === "sleep" ? "asleep" : name;
}

function hours(intervals: Interval[]) {
  let total = 0;
  let end = -Infinity;
  for (const [start, stop] of intervals.sort((a, b) => a[0] - b[0])) {
    total += Math.max(0, stop - Math.max(start, end));
    end = Math.max(end, stop);
  }
  return Math.round(total / 3600000 * 1000) / 1000;
}

type SleepDay = Map<string, Interval[]>;

const SLEEP_SUMMARY_KEYS: Record<string, string> = {
  totalSleep: "sleep_hours", deep: "sleep_deep_hours", rem: "sleep_rem_hours",
  core: "sleep_core_hours", awake: "sleep_awake_hours", inBed: "sleep_in_bed_hours",
};

function sleepSummaryRows(rows: JsonObject[], unit: unknown, timeZone: string): SyncMetric[] {
  const nights = new Map<string, JsonObject>();
  for (const row of rows) {
    const day = dailyDate(first(row, "date", "day", "sleepEnd"), timeZone);
    const total = number(row.totalSleep);
    if (total === null || total < 0) throw new Error("Invalid daily sleep summary");
    const previous = nights.get(day);
    if (!previous || total > (number(previous.totalSleep) ?? 0)) nights.set(day, row);
  }
  const result: SyncMetric[] = [];
  for (const [day, row] of nights) {
    const total = convert(number(row.totalSleep)!, unit, "sleep_hours");
    const sleepStages = ["core", "deep", "rem"];
    const staged = sleepStages.reduce((sum, stage) => sum + convert(number(row[stage]) ?? 0, unit, "sleep_hours"), 0);
    for (const [field, metric] of Object.entries(SLEEP_SUMMARY_KEYS)) {
      const raw = number(row[field]);
      if (raw === null) continue;
      const value = convert(raw, unit, metric);
      if (value < 0 || value > 24) throw new Error("Invalid duration in sleep summary");
      if (sleepStages.includes(field)) {
        if (staged <= 0 || staged > total + 0.02) continue;
      } else if (value === 0) {
        // Syntropy includes dates with no measured sleep; absence is not a
        // zero-hour night and should not erase valid historical entries.
        continue;
      }
      result.push({ day, metric, value: Math.round(value * 1000) / 1000, unit: "ч" });
    }
  }
  return result;
}

function standHourRows(rows: JsonObject[]): SyncMetric[] {
  const days = new Map<string, Set<string>>();
  for (const row of rows) {
    const rawStart = text(first(row, "start", "startDate", "start_date"));
    const start = dateTime(rawStart);
    if (!start || !rawStart) throw new Error("Invalid standing hour timestamp");
    const day = rawStart.slice(0, 10);
    if (!validDay(day)) throw new Error("Invalid standing hour day");
    const stood = days.get(day) ?? new Set<string>();
    const state = text(first(row, "value", "state"))?.toLowerCase();
    if (state === "stood") stood.add(start.toISOString().slice(0, 13));
    else if (state !== "idle") throw new Error("Unknown standing hour state");
    days.set(day, stood);
  }
  return [...days].map(([day, stood]) => ({ day, metric: "stand_hours", value: stood.size, unit: "шт" }));
}

function sourceName(row: JsonObject): string | null {
  const source = first(row, "sourceName", "source_name", "source", "device");
  return text(source) ?? text(object(source)?.name) ?? text(object(object(row.sourceRevision)?.source)?.name);
}

function sleepRows(rows: JsonObject[], timeZone: string): SyncMetric[] {
  const nights = new Map<string, Map<string, SleepDay>>();
  for (const row of rows) {
    const start = dateTime(first(row, "startDate", "start_date", "start", "started_at"));
    const end = dateTime(first(row, "endDate", "end_date", "end", "ended_at"));
    const stage = sleepStage(row);
    if (!start || !end || end <= start || !stage || !["asleep", "core", "deep", "rem", "awake", "inbed"].includes(stage)) {
      throw new Error("Unsupported sleep record; export sleep stages with start and end");
    }
    const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(end));
    const date = localDay(end.toISOString(), timeZone);
    const day = hour >= 18 ? nextDay(date) : date;
    const source = sourceName(row) ?? "default";
    const bySource = nights.get(day) ?? new Map<string, SleepDay>();
    const samples = bySource.get(source) ?? new Map<string, Interval[]>();
    const interval: Interval = [start.getTime(), end.getTime()];
    samples.set(stage, [...(samples.get(stage) ?? []), interval]);
    if (["core", "deep", "rem", "asleep"].includes(stage)) samples.set("total", [...(samples.get("total") ?? []), interval]);
    bySource.set(source, samples);
    nights.set(day, bySource);
  }
  const stageKeys: Record<string, string> = { total: "sleep_hours", deep: "sleep_deep_hours", rem: "sleep_rem_hours", core: "sleep_core_hours", awake: "sleep_awake_hours", inbed: "sleep_in_bed_hours" };
  const out: SyncMetric[] = [];
  for (const [day, sources] of nights) {
    // One coherent night's data from one source; overlapping WHOOP/Watch
    // sessions are not added together.
    const best = [...sources].sort((a, b) => hours(b[1].get("total") ?? []) - hours(a[1].get("total") ?? []) || a[0].localeCompare(b[0]))[0][1];
    const total = hours(best.get("total") ?? []);
    const staged = ["core", "deep", "rem"].reduce((sum, stage) => sum + hours(best.get(stage) ?? []), 0);
    for (const [stage, metric] of Object.entries(stageKeys)) {
      const intervals = best.get(stage);
      if (!intervals?.length || (["core", "deep", "rem"].includes(stage) && staged > total + 0.003)) continue;
      const value = hours(intervals);
      if (value > 0 && value <= 24) out.push({ day, metric, value, unit: "ч" });
    }
  }
  return out;
}

const WORKOUT_KINDS: Record<string, string> = {
  running: "run", run: "run", walking: "walk", walk: "walk", hiking: "hiking",
  cycling: "cycling", swimming: "swim", swim: "swim",
  traditionalstrengthtraining: "strength", functionalstrengthtraining: "strength", strengthtraining: "strength",
  strength: "strength", yoga: "yoga", pilates: "pilates", rowing: "rowing",
  elliptical: "elliptical", highintensityintervaltraining: "hiit", hiit: "hiit",
};

function legacyWorkoutId(start: Date, activity: string, timeZone: string): string | undefined {
  const identifier = activity.startsWith("HKWorkoutActivityType") ? activity : undefined;
  if (!identifier) return undefined;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    timeZoneName: "longOffset",
  }).formatToParts(start);
  const get = (type: string) => parts.find(part => part.type === type)?.value;
  const offset = (get("timeZoneName") ?? "").replace("GMT", "").replace(":", "") || "+0000";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")} ${offset}|${identifier}`;
}

function workoutRow(row: JsonObject, timeZone: string): SyntropyWorkout {
  const start = dateTime(first(row, "startDate", "start_date", "start", "started_at"));
  const end = dateTime(first(row, "endDate", "end_date", "end", "ended_at"));
  if (!start || !end || end <= start) throw new Error("Workout has invalid start or end");
  const activity = text(first(row, "activityType", "workoutActivityType", "workout_type", "kind", "activity", "type", "name"));
  if (!activity) throw new Error("Missing workout type");
  const kind = WORKOUT_KINDS[normalized(activity)] ?? "other";
  const rawDuration = number(row.duration);
  const seconds = number(first(row, "durationSeconds", "duration_seconds"));
  const minutes = number(first(row, "durationMinutes", "duration_min", "duration_minutes")) ??
    (seconds === null ? null : seconds / 60) ??
    (rawDuration !== null && first(row, "durationUnit", "duration_unit") ? convert(rawDuration, first(row, "durationUnit", "duration_unit"), "exercise_min") : (end.getTime() - start.getTime()) / 60000);
  if (minutes <= 0 || minutes > 1440) throw new Error("Invalid workout duration");
  const externalId = text(first(row, "uuid", "id", "external_id")) ?? `syntropy:${start.toISOString()}|${kind}`;
  return {
    external_id: externalId.toLowerCase(), performed_on: localDay(start.toISOString(), timeZone), kind,
    title: text(first(row, "title", "name"))?.slice(0, 120) ?? null,
    duration_min: Math.round(minutes * 1000) / 1000,
    distance_km: number(first(row, "distance_km", "distanceKm")) ??
      (number(first(row, "totalDistance", "distance")) !== null && first(row, "distanceUnit", "distance_unit")
        ? convert(number(first(row, "totalDistance", "distance"))!, first(row, "distanceUnit", "distance_unit"), "distance_km") : null),
    kcal: number(first(row, "kcal", "activeCalories", "activeEnergyKcal")) ??
      (number(first(row, "totalEnergyBurned", "activeEnergy")) !== null && first(row, "totalEnergyBurnedUnit", "energyUnit", "energy_unit")
        ? convert(number(first(row, "totalEnergyBurned", "activeEnergy"))!, first(row, "totalEnergyBurnedUnit", "energyUnit", "energy_unit"), "active_kcal") : null),
    avg_hr: number(first(row, "avg_hr", "averageHeartRate", "avgHeartRate")),
    max_hr: number(first(row, "max_hr", "maxHeartRate", "maximumHeartRate")),
    started_at: start.toISOString(), ended_at: end.toISOString(),
    legacy_external_id: legacyWorkoutId(start, activity, timeZone),
  };
}

type Group = { name: string; unit?: unknown; rows: JsonObject[] };

function groups(payload: unknown): Group[] {
  const root = object(payload);
  if (!root) throw new Error("Expected an object containing grouped health data");
  const data = object(root.data) ?? root;
  const grouping = text(first(data, "grouping", "interval", "granularity", "aggregationPeriod") ?? first(root, "grouping", "interval", "granularity", "aggregationPeriod"));
  if (grouping && !["day", "daily", "perday", "1day"].includes(normalized(grouping))) throw new Error("Select daily grouping for quantity metrics");
  const metricData = data.metrics ?? data.healthMetrics ?? data.quantities ?? data;
  const out: Group[] = [];
  const append = (name: string, values: unknown, unit?: unknown) => {
    if (!Array.isArray(values)) return;
    if (values.some(value => !object(value))) throw new Error("Invalid health data group");
    out.push({ name, unit, rows: values as JsonObject[] });
  };
  if (Array.isArray(metricData)) {
    for (const entry of metricData) {
      const group = object(entry);
      if (!group) throw new Error("Invalid metric group");
      const name = text(first(group, "name", "metric", "type", "identifier", "key"));
      if (!name) throw new Error("Missing metric identifier");
      const rows = first(group, "data", "samples", "values", "records");
      append(name, Array.isArray(rows) ? rows : [group], first(group, "unit", "units"));
    }
  } else {
    for (const [name, value] of Object.entries(object(metricData) ?? {})) {
      const group = object(value);
      append(name, Array.isArray(value) ? value : group && first(group, "data", "samples", "values", "records"), group && first(group, "unit", "units"));
    }
  }
  if (metricData !== data) {
    for (const name of ["workouts", "sleep", "sleepAnalysis", "sleepSamples", "sleepStages", "sleepSessions", "sleep_sessions"]) {
      append(name, data[name] ?? root[name]);
    }
  }
  return out;
}

/** Accept daily quantity totals and timestamped sleep/workout records. Reject
 * ambiguous partial data instead of overwriting correct daily health history. */
export function parseSyntropyExport(payload: unknown, timeZone: string): SyntropyBatch {
  const metrics = new Map<string, SyncMetric>();
  const workouts = new Map<string, { workout: SyntropyWorkout; source: string | null }>();
  const ignoredTypes = new Set<string>();
  const sleep: JsonObject[] = [];
  const add = (metric: SyncMetric) => {
    const key = `${metric.day}:${metric.metric}`;
    const previous = metrics.get(key);
    if (previous && previous.value !== metric.value) throw new Error(`Multiple values per day for ${metric.metric}; use daily grouping`);
    metrics.set(key, metric);
  };
  for (const group of groups(payload)) {
    const name = normalized(group.name);
    if (["workout", "workouts"].includes(name)) {
      for (const row of group.rows) {
        const workout = workoutRow(row, timeZone);
        const source = sourceName(row);
        const duplicate = [...workouts.values()].find((existing) =>
          existing.source && source && existing.source !== source &&
          existing.workout.kind === workout.kind &&
          Math.abs(Date.parse(existing.workout.started_at) - Date.parse(workout.started_at)) <= 90000 &&
          Math.abs(Date.parse(existing.workout.ended_at) - Date.parse(workout.ended_at)) <= 90000
        );
        if (duplicate) {
          // Prefer the Watch's matching workout when both devices report it;
          // leave other workouts on the same day independent.
          if (!/apple|watch/i.test(source ?? "") || /apple|watch/i.test(duplicate.source ?? "")) continue;
          workouts.delete(duplicate.workout.external_id);
        }
        workouts.set(workout.external_id, { workout, source });
      }
    } else if (["sleep", "sleepanalysis", "sleepsamples", "sleepstages", "sleepsessions"].includes(name)) {
      const summaries = group.rows.filter(row => row.totalSleep !== undefined);
      const intervals = group.rows.filter(row => row.totalSleep === undefined);
      for (const metric of sleepSummaryRows(summaries, group.unit ?? "hr", timeZone)) add(metric);
      sleep.push(...intervals);
    } else if (name === "applestandhour") {
      for (const metric of standHourRows(group.rows)) add(metric);
    } else {
      const key = metricKey(group.name);
      if (!key) { ignoredTypes.add(group.name.slice(0, 80)); continue; }
      for (const row of group.rows) {
        const metric = metricRow(row, key, group.unit, timeZone);
        if (!metric) continue;
        add(metric);
        if (key === "hr_avg") {
          for (const [field, alias] of [["min", "hr_min"], ["max", "hr_max"]] as const) {
            const value = number(first(row, field, field === "min" ? "Min" : "Max"));
            if (value !== null) add({ ...metric, metric: alias, value: convert(value, first(row, "unit", "units") ?? group.unit, alias) });
          }
        }
      }
    }
  }
  for (const metric of sleepRows(sleep, timeZone)) add(metric);
  if (!metrics.size && !workouts.size) throw new Error("No recognized Apple Health data in the export");
  return { metrics: [...metrics.values()], workouts: [...workouts.values()].map(({ workout }) => workout), ignoredTypes: [...ignoredTypes] };
}
