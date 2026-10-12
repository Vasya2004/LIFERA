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

async function runQuery(build) {
  const client = requireClient();
  const { data, error } = await build(client);
  if (error) throw error;
  return data;
}

const SKILL_FIELDS = ['title', 'description', 'status', 'level', 'target_level', 'started_on'];
const SESSION_FIELDS = ['skill_id', 'practiced_on', 'minutes', 'note', 'source_item_id'];

export const skillApi = {
  async list() {
    const data = await runQuery((client) =>
      client.from('skills').select('*').order('created_at', { ascending: true }),
    );
    return data ?? [];
  },

  async create(payload) {
    return runQuery((client) => client.from('skills').insert(pick(payload, SKILL_FIELDS)).select().single());
  },

  async update(id, payload) {
    return runQuery((client) =>
      client.from('skills').update(pick(payload, SKILL_FIELDS)).eq('id', id).select().single(),
    );
  },

  async remove(id) {
    await runQuery((client) => client.from('skills').delete().eq('id', id));
  },
};

export const sessionApi = {
  async list() {
    const data = await runQuery((client) =>
      client
        .from('skill_sessions')
        .select('*')
        .order('practiced_on', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(10000),
    );
    return data ?? [];
  },

  async create(payload) {
    return runQuery((client) =>
      client.from('skill_sessions').insert(pick(payload, SESSION_FIELDS)).select().single(),
    );
  },

  async remove(id) {
    await runQuery((client) => client.from('skill_sessions').delete().eq('id', id));
  },
};
