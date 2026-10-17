import { createClient } from '@/lib/supabase/client';
import { executeOrQueue, localSessionUserId } from '@/lib/offline/operations';
import { mutateCachedList } from '@/lib/archive-cache';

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
    const supabase = client(); const userId = await localSessionUserId(supabase);
    const optimistic = { id: crypto.randomUUID(), user_id: userId, ...payload(entry), created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    const row = await executeOrQueue(
      { userId, table: 'events', operation: 'insert', recordId: optimistic.id, payload: optimistic, dedupeKey: `journal:${entry.occurred_on}` },
      () => result(supabase.from('events').insert(optimistic).select(FIELDS).single()), optimistic,
    );
    const normalized = { ...row, mood: row.value == null ? null : Number(row.value) };
    mutateCachedList('journal:daily', (items) => [normalized, ...items.filter((item) => item.occurred_on !== normalized.occurred_on)]);
    return normalized;
  },

  async update(id, entry) {
    const supabase = client(); const userId = await localSessionUserId(supabase); const changes = payload(entry);
    const optimistic = { id, ...changes, updated_at: new Date().toISOString() };
    const row = await executeOrQueue(
      { userId, table: 'events', operation: 'update', recordId: id, payload: changes, dedupeKey: `journal:${entry.occurred_on}` },
      () => result(supabase.from('events').update(changes).eq('id', id).select(FIELDS).single()), optimistic,
    );
    const normalized = { ...row, mood: row.value == null ? null : Number(row.value) };
    mutateCachedList('journal:daily', (items) => items.map((item) => item.id === id || item.occurred_on === normalized.occurred_on ? { ...item, ...normalized } : item));
    return normalized;
  },

  async remove(id, occurredOn) {
    const supabase = client(); const userId = await localSessionUserId(supabase);
    await executeOrQueue(
      { userId, table: 'events', operation: 'delete', recordId: id, payload: {}, dedupeKey: `journal:${occurredOn}` },
      async () => { await result(supabase.from('events').delete().eq('id', id)); }, undefined,
    );
    mutateCachedList('journal:daily', (items) => items.filter((item) => item.id !== id));
  },
};
