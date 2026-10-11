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

function mapItem(row) {
  if (!row) return row;
  return { ...row, rating: row.rating != null ? Number(row.rating) : null, tags: row.tags ?? [] };
}

async function runQuery(build) {
  const client = requireClient();
  const { data, error } = await build(client);
  if (error) throw error;
  return data;
}

const ITEM_FIELDS = [
  'type',
  'title',
  'creator',
  'body',
  'status',
  'rating',
  'started_on',
  'finished_on',
  'url',
  'tags',
  'source_item_id',
  'skill_id',
];

/** Сколько записей загружаем целиком: хватает надолго, дальше поиск перейдёт на сервер (индексы в базе уже есть). */
const LOAD_LIMIT = 5000;

export const archiveApi = {
  async list() {
    const data = await runQuery((client) =>
      client
        .from('archive_items')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(LOAD_LIMIT),
    );
    return (data ?? []).map(mapItem);
  },

  async create(payload) {
    const data = await runQuery((client) =>
      client.from('archive_items').insert(pick(payload, ITEM_FIELDS)).select().single(),
    );
    return mapItem(data);
  },

  async update(id, payload) {
    const data = await runQuery((client) =>
      client.from('archive_items').update(pick(payload, ITEM_FIELDS)).eq('id', id).select().single(),
    );
    return mapItem(data);
  },

  async remove(id) {
    await runQuery((client) => client.from('archive_items').delete().eq('id', id));
  },
};
