import { HealthAggregator, type Summary } from "./import/aggregate.js";
import { ImportError, openExport, parseExport } from "./import/parse.js";
import { uploadMetrics, uploadWorkouts } from "./import/upload.js";
import { getUserContext } from "./session.js";
import { isValidDate } from "./util.js";

const USAGE = `Импорт из Apple Health

Использование:
  npm run import:health -- <export.zip | папка выгрузки | export.xml> [--since ГГГГ-ММ-ДД] [--min-workout-minutes N] [--apply]

По умолчанию делается пробный прогон: файл читается, показывается, что найдено, и ничего не записывается.
Тренировки короче 3 минут (случайные запуски на часах) пропускаются, порог меняется параметром --min-workout-minutes.
Для загрузки в базу добавьте --apply. Повторная загрузка безопасна: дни заменяются, тренировки не дублируются.`;

const METRIC_LABELS: Record<string, string> = {
  sleep_hours: "Сон",
  sleep_deep_hours: "Глубокий сон",
  sleep_rem_hours: "REM-сон",
  resting_hr: "Пульс покоя",
  hrv: "Вариабельность пульса",
  steps: "Шаги",
  active_kcal: "Активные калории",
  weight: "Вес",
  body_fat: "Процент жира",
  water_ml: "Вода",
  caffeine_mg: "Кофеин",
};

function parseArgs(argv: string[]) {
  let input: string | null = null;
  let since: string | null = null;
  let apply = false;
  let minWorkoutMinutes = 3;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] as string;
    if (arg === "--apply") apply = true;
    else if (arg === "--since") since = argv[++i] ?? null;
    else if (arg.startsWith("--since=")) since = arg.slice("--since=".length);
    else if (arg === "--min-workout-minutes" || arg.startsWith("--min-workout-minutes=")) {
      const raw = arg.includes("=") ? arg.slice(arg.indexOf("=") + 1) : argv[++i];
      const parsed = Number(raw);
      if (raw === undefined || !Number.isFinite(parsed) || parsed < 0) {
        throw new ImportError("--min-workout-minutes нужно число минут, например 3");
      }
      minWorkoutMinutes = parsed;
    }
    else if (arg.startsWith("--")) throw new ImportError(`Неизвестный параметр ${arg}\n\n${USAGE}`);
    else if (!input) input = arg;
  }
  if (!input) throw new ImportError(USAGE);
  if (since !== null && !isValidDate(since)) {
    throw new ImportError("--since нужно в формате ГГГГ-ММ-ДД, например 2025-01-01");
  }
  return { input, since, apply, minWorkoutMinutes };
}

function printSummary(summary: Summary, workoutCount: number, kinds: Record<string, number>) {
  console.log(`Просмотрено записей: ${summary.recordsSeen}, тренировок: ${summary.workoutsSeen}`);
  if (summary.skippedBeforeSince) console.log(`Пропущено как более старые, чем --since: ${summary.skippedBeforeSince}`);
  if (summary.skippedShortWorkouts) console.log(`Пропущено коротких тренировок: ${summary.skippedShortWorkouts}`);
  if (summary.skippedInvalid) console.log(`Отброшено как некорректные: ${summary.skippedInvalid}`);
  console.log("\nПоказатели по дням:");
  const entries = Object.entries(summary.metricDays);
  if (entries.length === 0) console.log("  ничего не найдено");
  for (const [metric, info] of entries) {
    console.log(`  ${(METRIC_LABELS[metric] ?? metric).padEnd(24)} ${String(info.days).padStart(5)} дн.  (${info.first} … ${info.last})`);
  }
  console.log(`\nТренировки: ${workoutCount}`);
  for (const [kind, count] of Object.entries(kinds)) console.log(`  ${kind.padEnd(12)} ${count}`);
}

async function main() {
  const { input, since, apply, minWorkoutMinutes } = parseArgs(process.argv.slice(2));

  console.log(`Читаю ${input}${since ? ` (с ${since})` : ""} …`);
  const aggregator = new HealthAggregator(since, minWorkoutMinutes);
  let lastReport = 0;
  await parseExport(openExport(input), aggregator, (chars) => {
    if (chars - lastReport > 50_000_000) {
      lastReport = chars;
      process.stdout.write(`  прочитано ~${Math.round(chars / 1_000_000)} МБ\r`);
    }
  });
  const { metrics, workouts, summary } = aggregator.result();

  const kinds: Record<string, number> = {};
  for (const w of workouts) kinds[w.kind] = (kinds[w.kind] ?? 0) + 1;
  printSummary(summary, workouts.length, kinds);

  if (metrics.length === 0 && workouts.length === 0) {
    console.log("\nЗагружать нечего.");
    return;
  }
  if (!apply) {
    console.log("\nПробный прогон: в базу ничего не записано. Для загрузки запустите ту же команду с --apply.");
    return;
  }

  const { client, userId } = await getUserContext();
  console.log("\nЗагружаю в базу …");
  await uploadMetrics(client, userId, metrics, (done, total) => process.stdout.write(`  показатели: ${done}/${total}\r`));
  console.log(`  показатели: ${metrics.length}/${metrics.length}   `);
  await uploadWorkouts(client, userId, workouts, (done, total) => process.stdout.write(`  тренировки: ${done}/${total}\r`));
  console.log(`  тренировки: ${workouts.length}/${workouts.length}   `);
  console.log("\nГотово. Записи помечены как apple_health, откройте раздел «Здоровье».");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
