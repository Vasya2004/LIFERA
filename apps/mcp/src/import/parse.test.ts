import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { HealthAggregator } from "./aggregate.js";
import { ImportError, openExport, parseExport } from "./parse.js";

// Выгрузка в том виде, в каком её делает Apple: DOCTYPE с внутренним описанием, записи в одну строку,
// тренировки с вложенными элементами.
const XML = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE HealthData [
<!-- HealthKit Export Version: 14 -->
<!ELEMENT HealthData (ExportDate,Me,(Record|Correlation|Workout|ActivitySummary)*)>
<!ATTLIST HealthData
  locale CDATA #REQUIRED
>
<!ELEMENT Record (MetadataEntry*,HeartRateVariabilityMetadataList?)>
<!ATTLIST Record
  type CDATA #REQUIRED
  value CDATA #IMPLIED
>
]>
<HealthData locale="ru_RU">
 <ExportDate value="2026-10-11 15:00:00 +0300"/>
 <Me HKCharacteristicTypeIdentifierDateOfBirth="1990-01-01"/>
 <Record type="HKQuantityTypeIdentifierHeartRate" sourceName="Apple Watch" unit="count/min" startDate="2026-10-11 07:00:00 +0300" endDate="2026-10-11 07:00:05 +0300" value="70"/>
 <Record type="HKQuantityTypeIdentifierRestingHeartRate" sourceName="Apple Watch" unit="count/min" startDate="2026-10-11 08:00:00 +0300" endDate="2026-10-11 08:00:00 +0300" value="54">
  <MetadataEntry key="HKMetadataKeySyncVersion" value="1"/>
 </Record>
 <Record type="HKQuantityTypeIdentifierStepCount" sourceName="Apple Watch" unit="count" startDate="2026-10-11 09:00:00 +0300" endDate="2026-10-11 09:10:00 +0300" value="1200"/>
 <Record type="HKQuantityTypeIdentifierStepCount" sourceName="iPhone Васи" unit="count" startDate="2026-10-11 09:00:00 +0300" endDate="2026-10-11 09:10:00 +0300" value="1100"/>
 <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Apple Watch" value="HKCategoryValueSleepAnalysisAsleepCore" startDate="2026-10-10 23:00:00 +0300" endDate="2026-10-11 02:00:00 +0300"/>
 <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Apple Watch" value="HKCategoryValueSleepAnalysisAsleepDeep" startDate="2026-10-11 02:00:00 +0300" endDate="2026-10-11 03:30:00 +0300"/>
 <Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="30" durationUnit="min" totalDistance="4.5" totalDistanceUnit="km" totalEnergyBurned="320" totalEnergyBurnedUnit="kcal" sourceName="Apple Watch" startDate="2026-10-11 06:00:00 +0300" endDate="2026-10-11 06:30:00 +0300">
  <MetadataEntry key="HKIndoorWorkout" value="0"/>
  <WorkoutStatistics type="HKQuantityTypeIdentifierHeartRate" startDate="2026-10-11 06:00:00 +0300" endDate="2026-10-11 06:30:00 +0300" average="150" minimum="100" maximum="175" unit="count/min"/>
 </Workout>
 <ActivitySummary dateComponents="2026-10-11" activeEnergyBurned="400"/>
</HealthData>
`;

let dir: string;
let xmlPath: string;
let folderPath: string;
let zipPath: string;

before(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "lifera-import-test-"));
  xmlPath = path.join(dir, "export.xml");
  fs.writeFileSync(xmlPath, XML);

  folderPath = path.join(dir, "folder");
  fs.mkdirSync(path.join(folderPath, "apple_health_export"), { recursive: true });
  fs.writeFileSync(path.join(folderPath, "apple_health_export", "export.xml"), XML);

  const zipSource = path.join(dir, "zipsrc");
  fs.mkdirSync(path.join(zipSource, "apple_health_export"), { recursive: true });
  fs.writeFileSync(path.join(zipSource, "apple_health_export", "export.xml"), XML);
  fs.writeFileSync(path.join(zipSource, "apple_health_export", "export_cda.xml"), "<ClinicalDocument/>");
  zipPath = path.join(dir, "export.zip");
  const zipped = spawnSync("zip", ["-qr", zipPath, "apple_health_export"], { cwd: zipSource });
  assert.equal(zipped.status, 0, "zip должен создать архив для теста");
});

after(() => fs.rmSync(dir, { recursive: true, force: true }));

async function run(input: string) {
  const aggregator = new HealthAggregator();
  await parseExport(openExport(input), aggregator);
  return aggregator.result();
}

function check(result: Awaited<ReturnType<typeof run>>) {
  const byMetric = Object.fromEntries(result.metrics.map((m) => [m.metric, m.value]));
  assert.equal(byMetric.resting_hr, 54);
  assert.equal(byMetric.steps, 1200);
  assert.equal(byMetric.sleep_hours, 4.5);
  assert.equal(byMetric.sleep_deep_hours, 1.5);
  assert.equal(result.workouts.length, 1);
  assert.equal(result.workouts[0]?.avg_hr, 150);
  assert.equal(result.workouts[0]?.kind, "run");
  assert.equal(result.summary.workoutsSeen, 1);
}

test("разбор export.xml с DOCTYPE, вложенными элементами и кириллицей", async () => {
  check(await run(xmlPath));
});

test("разбор папки выгрузки", async () => {
  check(await run(folderPath));
});

test("разбор export.zip: берётся основной xml, а не export_cda.xml", async () => {
  check(await run(zipPath));
});

test("отсутствующий файл даёт понятную ошибку", () => {
  assert.throws(() => openExport(path.join(dir, "нет-такого.zip")), ImportError);
});

test("повреждённый xml даёт понятную ошибку", async () => {
  const broken = path.join(dir, "broken.xml");
  fs.writeFileSync(broken, '<?xml version="1.0"?><HealthData><Record type="x" value="1"></HealthData>');
  await assert.rejects(run(broken), ImportError);
});

test("команда в режиме пробного прогона ничего не пишет и не требует входа", () => {
  const cli = path.join(import.meta.dirname, "..", "import-health.js");
  const result = spawnSync(process.execPath, [cli, xmlPath], {
    encoding: "utf8",
    env: { PATH: process.env.PATH ?? "", HOME: dir },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Пробный прогон/);
  assert.match(result.stdout, /Сон/);
  assert.match(result.stdout, /Тренировки: 1/);
});

test("порог коротких тренировок читается из параметра, неверное значение даёт подсказку", () => {
  const cli = path.join(import.meta.dirname, "..", "import-health.js");
  const env = { PATH: process.env.PATH ?? "", HOME: dir };
  const strict = spawnSync(process.execPath, [cli, xmlPath, "--min-workout-minutes", "45"], { encoding: "utf8", env });
  assert.equal(strict.status, 0, strict.stderr);
  assert.match(strict.stdout, /Пропущено коротких тренировок: 1/);
  const bad = spawnSync(process.execPath, [cli, xmlPath, "--min-workout-minutes", "abc"], { encoding: "utf8", env });
  assert.notEqual(bad.status, 0);
  assert.match(bad.stderr, /min-workout-minutes/);
});

test("команда без пути и с неверной датой показывает подсказку", () => {
  const cli = path.join(import.meta.dirname, "..", "import-health.js");
  const noPath = spawnSync(process.execPath, [cli], { encoding: "utf8", env: { PATH: process.env.PATH ?? "", HOME: dir } });
  assert.notEqual(noPath.status, 0);
  assert.match(noPath.stderr, /Использование/);
  const badDate = spawnSync(process.execPath, [cli, xmlPath, "--since", "11.10.2026"], {
    encoding: "utf8",
    env: { PATH: process.env.PATH ?? "", HOME: dir },
  });
  assert.notEqual(badDate.status, 0);
  assert.match(badDate.stderr, /ГГГГ-ММ-ДД/);
});
