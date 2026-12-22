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
    const client = requireClient(); const userId = await localSessionUserId(client);
    const row = { id: crypto.randomUUID(), user_id: userId, ...pick(payload, SESSION_FIELDS), source: 'app', created_at: new Date().toISOString() };
    const session = await executeOrQueue(
      { userId, table: 'skill_sessions', operation: 'insert', recordId: row.id, payload: row, dedupeKey: `practice:${row.id}` },
      () => runQuery((active) => active.from('skill_sessions').insert(row).select().single()), row,
    );
    mutateCachedList('skills:sessions', (items) => [session, ...items.filter((item) => item.id !== session.id)]);
    return session;
  },

  async remove(id) {
    const client = requireClient(); const userId = await localSessionUserId(client);
    await executeOrQueue(
      { userId, table: 'skill_sessions', operation: 'delete', recordId: id, payload: {}, dedupeKey: `practice:${id}` },
      async () => { await runQuery((active) => active.from('skill_sessions').delete().eq('id', id)); }, undefined,
    );
    mutateCachedList('skills:sessions', (items) => items.filter((item) => item.id !== id));
  },
};
