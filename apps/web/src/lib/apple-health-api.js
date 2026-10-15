// Запись данных из Apple Здоровья в базу и чтение для страницы «Все показатели».
import { createClient } from '@/lib/supabase/client';
import { chunk, dedupeWorkouts, metricRows, workoutRows } from '@/lib/apple-health';

const WRITE_CHUNK = 500;
const PAGE = 1000;

async function currentUserId(client) {
  // getSession читает токен из хранилища без обращения к серверу авторизации
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  const id = data.session?.user?.id;
  if (!id) throw new Error('Нужно войти в аккаунт');
  return id;
}

/** Записывает пакет: показатели по дням и тренировки. Повторная запись заменяет значения, дублей не будет. */
export async function saveBatch(batch) {
  const client = createClient();
  const userId = await currentUserId(client);
  const metrics = metricRows(userId, batch.metrics ?? []);
  let workouts = workoutRows(userId, batch.workouts ?? []);
  if (workouts.length > 0) {
    // Одна тренировка могла прийти из двух источников с разными номерами: сверяем с уже сохранёнными
    const days = workouts.map((w) => w.performed_on).sort();
    const { data: existing, error: existingError } = await client
      .from('workouts')
      .select('external_id, performed_on, kind, duration_min')
      .eq('source', 'apple_health')
      .gte('performed_on', days[0])
      .lte('performed_on', days[days.length - 1]);
    if (existingError) throw existingError;
    workouts = dedupeWorkouts(workouts, (existing ?? []).map((w) => ({ ...w, duration_min: Number(w.duration_min) })));
  }

  for (const part of chunk(metrics, WRITE_CHUNK)) {
    const { error } = await client.from('health_metrics').upsert(part, { onConflict: 'user_id,day,metric,source' });
    if (error) throw error;
  }
  for (const part of chunk(workouts, WRITE_CHUNK)) {
    const { error } = await client.from('workouts').upsert(part, { onConflict: 'user_id,source,external_id' });
    if (error) throw error;
  }
  return { metrics: metrics.length, workouts: workouts.length };
}

/** Все показатели Apple Здоровья с указанного дня (постранично: в одном запросе база отдаёт не больше 1000 строк). */
export async function listAppleMetricsSince(fromDay) {
  const client = createClient();
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await client
      .from('health_metrics')
      .select('day, metric, value')
      .eq('source', 'apple_health')
      .gte('day', fromDay)
      .order('day', { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []).map((r) => ({ day: r.day, metric: r.metric, value: Number(r.value) })));
    if (!data || data.length < PAGE) break;
  }
  return rows;
}
