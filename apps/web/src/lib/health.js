import { createClient } from '@/lib/supabase/client';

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

async function currentUserId() {
  const client = requireClient();
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  await assertNoError(error);
  if (!user) throw new Error('Нужно войти в аккаунт');
  return user.id;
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
        .select('id, day, metric, value, unit, source')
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
  async save({ day, metric, value, unit }) {
    const userId = await currentUserId();
    await runQuery((client) =>
      client
        .from('health_metrics')
        .upsert(
          { user_id: userId, day, metric, value, unit: unit || null, source: 'app' },
          { onConflict: 'user_id,day,metric,source' },
        ),
    );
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
    const data = await runQuery((client) =>
      client.from('meals').insert(pick(payload, MEAL_FIELDS)).select().single(),
    );
    return toNumbers(data, NUMERIC_MEAL);
  },

  async remove(id) {
    await runQuery((client) => client.from('meals').delete().eq('id', id));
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
    const data = await runQuery((client) =>
      client.from('workouts').insert(pick(payload, WORKOUT_FIELDS)).select().single(),
    );
    return toNumbers(data, NUMERIC_WORKOUT);
  },

  async remove(id) {
    await runQuery((client) => client.from('workouts').delete().eq('id', id));
  },
};
