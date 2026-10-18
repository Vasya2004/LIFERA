import { createClient } from '@/lib/supabase/client';
import { executeOrQueue, localSessionUserId } from '@/lib/offline/operations';
import { mutateCachedList } from '@/lib/archive-cache';

function requireClient() {
  return createClient();
}

function pick(data, fields) {
  const result = {};
  for (const field of fields) {
    if (data[field] === undefined) continue;
    const value = data[field];
    result[field] = value === '' || (typeof value === 'number' && Number.isNaN(value))
      ? null
      : value;
  }
  return result;
}

const NUMERIC_MEAL = ['kcal', 'protein_g', 'fat_g', 'carbs_g'];
const NUMERIC_WORKOUT = ['duration_min', 'distance_km', 'kcal', 'avg_hr', 'max_hr', 'rpe'];

function toNumbers(row, fields) {
  if (!row) return row;
  const next = { ...row };
  for (const field of fields) {
    if (next[field] != null) next[field] = Number(next[field]);
  }
  return next;
}

async function assertNoError(error) {
  if (error) throw error;
}

async function runQuery(build) {
  const client = requireClient();
  const { data, error } = await build(client);
  await assertNoError(error);
  return data;
}

const MEAL_FIELDS = [
  'eaten_on',
  'meal_type',
  'description',
  'kcal',
  'protein_g',
  'fat_g',
  'carbs_g',
];
const WORKOUT_FIELDS = [
  'performed_on',
  'kind',
  'title',
  'duration_min',
  'distance_km',
  'kcal',
  'avg_hr',
  'max_hr',
  'rpe',
  'note',
];

export const metricApi = {
  async listSince(fromDay) {
    // База отдаёт не больше 1000 строк за запрос, а показателей из Apple Здоровья много: читаем постранично
    const PAGE = 1000;
    const client = requireClient();
    const rows = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await client
        .from('health_metrics')
        .select('id, day, metric, value, unit, source, note')
        .gte('day', fromDay)
        .order('day', { ascending: true })
        .order('id', { ascending: true })
        .range(from, from + PAGE - 1);
      await assertNoError(error);
      rows.push(...(data ?? []));
      if (!data || data.length < PAGE) break;
    }
    return rows.map((row) => ({ ...row, value: Number(row.value) }));
  },

  /** Записывает показатель за день; повторная запись за тот же день заменяет значение. */
  async save({ day, metric, value, unit, note }) {
    const client = requireClient();
    const userId = await localSessionUserId(client);
    const row = { user_id: userId, day, metric, value, unit: unit || null, note: note || null, source: 'app' };
    await executeOrQueue(
      { userId, table: 'health_metrics', operation: 'upsert', recordId: `${day}:${metric}:app`, payload: row, dedupeKey: `health:${day}:${metric}:app`, onConflict: 'user_id,day,metric,source' },
      async () => { const { error } = await client.from('health_metrics').upsert(row, { onConflict: 'user_id,day,metric,source' }); await assertNoError(error); },
      undefined,
    );
    const optimistic = { id: `${day}:${metric}:app`, ...row, value: Number(value) };
    for (const key of ['health:metrics', 'health:metrics:90']) {
      mutateCachedList(key, (items) => [...items.filter((item) => !(item.day === day && item.metric === metric && item.source === 'app')), optimistic].sort((a, b) => String(a.day).localeCompare(String(b.day))));
    }
    return optimistic;
  },
};

export const mealApi = {
  async listSince(fromDay) {
    const data = await runQuery((client) =>
      client
        .from('meals')
        .select('*')
        .gte('eaten_on', fromDay)
        .order('eaten_on', { ascending: false })
        .order('created_at', { ascending: false }),
    );
    return (data ?? []).map((row) => toNumbers(row, NUMERIC_MEAL));
  },

  async create(payload) {
    const client = requireClient();
    const userId = await localSessionUserId(client);
    const row = { id: crypto.randomUUID(), user_id: userId, ...pick(payload, MEAL_FIELDS), created_at: new Date().toISOString() };
    const data = await executeOrQueue(
      { userId, table: 'meals', operation: 'insert', recordId: row.id, payload: row, dedupeKey: `meal:${row.id}` },
      async () => { const { data: saved, error } = await client.from('meals').insert(row).select().single(); await assertNoError(error); return saved; },
      row,
    );
    const normalized = toNumbers(data, NUMERIC_MEAL);
    mutateCachedList('health:meals', (items) => [normalized, ...items.filter((item) => item.id !== normalized.id)]);
    return normalized;
  },

  async remove(id) {
    const client = requireClient(); const userId = await localSessionUserId(client);
    await executeOrQueue(
      { userId, table: 'meals', operation: 'delete', recordId: id, payload: {}, dedupeKey: `meal:${id}` },
      async () => { const { error } = await client.from('meals').delete().eq('id', id); await assertNoError(error); }, undefined,
    );
    mutateCachedList('health:meals', (items) => items.filter((item) => item.id !== id));
  },
};

export const workoutApi = {
  async listSince(fromDay) {
    const data = await runQuery((client) =>
      client
        .from('workouts')
        .select('*')
        .gte('performed_on', fromDay)
        .order('performed_on', { ascending: false })
        .order('created_at', { ascending: false }),
    );
    return (data ?? []).map((row) => toNumbers(row, NUMERIC_WORKOUT));
  },

  async create(payload) {
    const client = requireClient();
    const userId = await localSessionUserId(client);
    const row = { id: crypto.randomUUID(), user_id: userId, ...pick(payload, WORKOUT_FIELDS), source: 'app', created_at: new Date().toISOString() };
    const data = await executeOrQueue(
      { userId, table: 'workouts', operation: 'insert', recordId: row.id, payload: row, dedupeKey: `workout:${row.id}` },
      async () => { const { data: saved, error } = await client.from('workouts').insert(row).select().single(); await assertNoError(error); return saved; }, row,
    );
    const normalized = toNumbers(data, NUMERIC_WORKOUT);
    mutateCachedList('health:workouts', (items) => [normalized, ...items.filter((item) => item.id !== normalized.id)]);
    return normalized;
  },

  async remove(id) {
    const client = requireClient(); const userId = await localSessionUserId(client);
    await executeOrQueue(
      { userId, table: 'workouts', operation: 'delete', recordId: id, payload: {}, dedupeKey: `workout:${id}` },
      async () => { const { error } = await client.from('workouts').delete().eq('id', id); await assertNoError(error); }, undefined,
    );
    mutateCachedList('health:workouts', (items) => items.filter((item) => item.id !== id));
  },
};
