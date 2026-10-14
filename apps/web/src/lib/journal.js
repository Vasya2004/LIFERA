import { createClient } from '@/lib/supabase/client';

const FIELDS = 'id, title, body, value, tags, occurred_on, created_at, updated_at';

function client() {
  return createClient();
}

async function result(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

function payload(entry) {
  return {
    kind: 'daily',
    title: entry.title?.trim() || null,
    body: entry.body.trim(),
    value: entry.mood ?? null,
    occurred_on: entry.occurred_on,
    tags: entry.tags ?? [],
  };
}

export const journalApi = {
  async list() {
    const rows = await result(
      client()
        .from('events')
        .select(FIELDS)
        .eq('kind', 'daily')
        .order('occurred_on', { ascending: false })
        .order('updated_at', { ascending: false }),
    );
    return (rows ?? []).map((row) => ({ ...row, mood: row.value == null ? null : Number(row.value) }));
  },

  async create(entry) {
    const row = await result(client().from('events').insert(payload(entry)).select(FIELDS).single());
    return { ...row, mood: row.value == null ? null : Number(row.value) };
  },

  async update(id, entry) {
    const row = await result(client().from('events').update(payload(entry)).eq('id', id).select(FIELDS).single());
    return { ...row, mood: row.value == null ? null : Number(row.value) };
  },

  async remove(id) {
    await result(client().from('events').delete().eq('id', id));
  },
};
