import type { SupabaseClient } from "@supabase/supabase-js";
import type { MetricOut, WorkoutOut } from "./aggregate.js";

const CHUNK = 500;
const SOURCE = "apple_health";

function chunks<T>(rows: T[], size = CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
}

/** Показатели по дням: повторная загрузка заменяет значения, дублей нет. */
export async function uploadMetrics(
  client: SupabaseClient,
  userId: string,
  metrics: MetricOut[],
  onProgress?: (done: number, total: number) => void,
): Promise<void> {
  let done = 0;
  for (const part of chunks(metrics)) {
    const { error } = await client.from("health_metrics").upsert(
      part.map((m) => ({
        user_id: userId,
        day: m.day,
        metric: m.metric,
        value: m.value,
        unit: m.unit || null,
        source: SOURCE,
      })),
      { onConflict: "user_id,day,metric,source" },
    );
    if (error) throw new Error(`Не удалось записать показатели: ${error.message}`);
    done += part.length;
    onProgress?.(done, metrics.length);
  }
}

/** Тренировки: ключ — external_id, повторная загрузка обновляет, а не дублирует. */
export async function uploadWorkouts(
  client: SupabaseClient,
  userId: string,
  workouts: WorkoutOut[],
  onProgress?: (done: number, total: number) => void,
): Promise<void> {
  let done = 0;
  for (const part of chunks(workouts)) {
    const { error } = await client.from("workouts").upsert(
      part.map((w) => ({ user_id: userId, source: SOURCE, ...w })),
      { onConflict: "user_id,source,external_id" },
    );
    if (error) throw new Error(`Не удалось записать тренировки: ${error.message}`);
    done += part.length;
    onProgress?.(done, workouts.length);
  }
}
