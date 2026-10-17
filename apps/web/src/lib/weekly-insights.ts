type Metric = { day: string; metric: string; value: number | string };
type Journal = { occurred_on: string; mood?: number | null };
type Workout = { performed_on: string };
type HabitLog = { log_date: string };

export type WeeklyInsight = { id: string; title: string; detail: string; tone: "positive" | "neutral" };

function average(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function correlation(pairs: Array<[number, number]>) {
  if (pairs.length < 4) return null;
  const xs = pairs.map(([x]) => x);
  const ys = pairs.map(([, y]) => y);
  const ax = average(xs); const ay = average(ys);
  const numerator = pairs.reduce((sum, [x, y]) => sum + (x - ax) * (y - ay), 0);
  const denominator = Math.sqrt(xs.reduce((sum, x) => sum + (x - ax) ** 2, 0) * ys.reduce((sum, y) => sum + (y - ay) ** 2, 0));
  return denominator === 0 ? null : numerator / denominator;
}

function nextDay(day: string) {
  const date = new Date(`${day}T00:00:00Z`); date.setUTCDate(date.getUTCDate() + 1); return date.toISOString().slice(0, 10);
}

export function weeklyInsights({ metrics, journal, workouts, habitLogs }: { metrics: Metric[]; journal: Journal[]; workouts: Workout[]; habitLogs: HabitLog[] }): WeeklyInsight[] {
  const habitCounts = new Map<string, number>();
  for (const log of habitLogs) habitCounts.set(log.log_date, (habitCounts.get(log.log_date) ?? 0) + 1);
  const result: WeeklyInsight[] = [];

  const moodPairs = journal.filter((entry) => entry.mood != null && habitCounts.has(entry.occurred_on)).map((entry) => [habitCounts.get(entry.occurred_on) ?? 0, Number(entry.mood)] as [number, number]);
  const moodLink = correlation(moodPairs);
  if (moodLink != null && Math.abs(moodLink) >= 0.25) result.push({ id: "habits-mood", title: moodLink > 0 ? "Привычки идут рядом с настроением" : "Насыщенные дни требуют восстановления", detail: moodLink > 0 ? "В дни с большим числом выполнений настроение обычно выше." : "В дни с большим числом выполнений настроение чаще ниже — возможно, нагрузку стоит распределить мягче.", tone: moodLink > 0 ? "positive" : "neutral" });

  const sleep = new Map(metrics.filter((row) => row.metric === "sleep_hours").map((row) => [row.day, Number(row.value)]));
  const workoutSleep = workouts.map((item) => sleep.get(nextDay(item.performed_on))).filter((value): value is number => Number.isFinite(value));
  const workoutDays = new Set(workouts.map((item) => nextDay(item.performed_on)));
  const otherSleep = [...sleep].filter(([day]) => !workoutDays.has(day)).map(([, value]) => value);
  if (workoutSleep.length >= 2 && otherSleep.length >= 2) {
    const delta = average(workoutSleep) - average(otherSleep);
    if (Math.abs(delta) >= 0.25) result.push({ id: "workout-sleep", title: delta > 0 ? "После тренировок сон немного длиннее" : "После тренировок сон немного короче", detail: `Разница в среднем ${Math.abs(delta).toFixed(1).replace('.', ',')} ч. Это наблюдение, а не медицинский вывод.`, tone: delta > 0 ? "positive" : "neutral" });
  }

  const sleepPairs = [...sleep].filter(([day]) => habitCounts.has(day)).map(([day, value]) => [habitCounts.get(day) ?? 0, value] as [number, number]);
  const sleepLink = correlation(sleepPairs);
  if (sleepLink != null && Math.abs(sleepLink) >= 0.25 && result.length < 3) result.push({ id: "habits-sleep", title: sleepLink > 0 ? "Сон поддерживает ритм" : "Ритм плотнее после короткого сна", detail: sleepLink > 0 ? "Больше выполненных привычек совпадает с более долгим сном." : "После короткого сна вы чаще стараетесь закрыть больше привычек — следите за нагрузкой.", tone: sleepLink > 0 ? "positive" : "neutral" });

  return result.slice(0, 3);
}
