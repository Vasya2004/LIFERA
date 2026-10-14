import { createClient } from '@/lib/supabase/client';
import { todayISO } from '@/lib/doit-dates';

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

const NUMERIC_GOAL = ['start_value', 'current_value', 'target_value'];

function mapGoal(row) {
  if (!row) return row;
  const next = { ...row };
  for (const field of NUMERIC_GOAL) {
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

const GOAL_FIELDS = [
  'title',
  'description',
  'area',
  'status',
  'target_date',
  'unit',
  'start_value',
  'current_value',
  'target_value',
  'skill_id',
];
const ACHIEVEMENT_FIELDS = ['title', 'description', 'area', 'achieved_on', 'award', 'medal', 'emblem'];

export const goalApi = {
  async list() {
    const data = await runQuery((client) =>
      client
        .from('goals')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false }),
    );
    return (data ?? []).map(mapGoal);
  },

  async create(payload, stepTitles = []) {
    const goal = mapGoal(
      await runQuery((client) => client.from('goals').insert(pick(payload, GOAL_FIELDS)).select().single()),
    );
    const titles = stepTitles.map((title) => title.trim()).filter(Boolean);
    if (titles.length > 0) {
      await runQuery((client) =>
        client.from('goal_steps').insert(
          titles.map((title, index) => ({ goal_id: goal.id, title, sort_order: index })),
        ),
      );
    }
    return goal;
  },

  async update(id, payload) {
    const data = await runQuery((client) =>
      client.from('goals').update(pick(payload, GOAL_FIELDS)).eq('id', id).select().single(),
    );
    return mapGoal(data);
  },

  async remove(id) {
    await runQuery((client) => client.from('goals').delete().eq('id', id));
  },

  /** Цель становится достигнутой и создаёт достижение одним действием (функция в базе). */
  async achieve(id) {
    return runQuery((client) =>
      client.rpc('lifera_achieve_goal', { p_goal_id: id, p_achieved_on: todayISO() }),
    );
  },

  async reopen(id) {
    return runQuery((client) => client.rpc('lifera_reopen_goal', { p_goal_id: id }));
  },
};

export const stepApi = {
  async list() {
    const data = await runQuery((client) =>
      client
        .from('goal_steps')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
    );
    return data ?? [];
  },

  async add(goalId, title, sortOrder = 0) {
    await runQuery((client) =>
      client.from('goal_steps').insert({ goal_id: goalId, title: title.trim(), sort_order: sortOrder }),
    );
  },

  async setDone(id, done) {
    await runQuery((client) =>
      client.from('goal_steps').update({ done_on: done ? todayISO() : null }).eq('id', id),
    );
  },

  async remove(id) {
    await runQuery((client) => client.from('goal_steps').delete().eq('id', id));
  },
};

export const achievementApi = {
  async list() {
    const data = await runQuery((client) =>
      client
        .from('achievements')
        .select('*')
        .order('achieved_on', { ascending: false })
        .order('created_at', { ascending: false }),
    );
    return data ?? [];
  },

  async create(payload) {
    return runQuery((client) =>
      client.from('achievements').insert(pick(payload, ACHIEVEMENT_FIELDS)).select().single(),
    );
  },

  async remove(id) {
    await runQuery((client) => client.from('achievements').delete().eq('id', id));
  },
};
