import { createClient } from '@/lib/supabase/client';

function requireClient() {
  return createClient();
}

function pick(data, fields) {
  const result = {};
  for (const field of fields) {
    if (data[field] === undefined) continue;
    const value = field === 'photos'
      ? (data[field] ?? []).map(toStoredMediaReference)
      : field === 'cover_url'
        ? toStoredMediaReference(data[field])
        : data[field];
    result[field] = value === '' || (typeof value === 'number' && Number.isNaN(value))
      ? null
      : value;
  }
  return result;
}

function mediaPath(value) {
  if (typeof value !== 'string' || !value) return null;
  if (value.startsWith('media:')) return value.slice('media:'.length);
  const marker = '/storage/v1/object/';
  const markerIndex = value.indexOf(marker);
  if (markerIndex === -1) return null;
  const rest = value.slice(markerIndex + marker.length);
  const match = rest.match(/^(?:public|sign)\/media\/([^?]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function toStoredMediaReference(value) {
  const path = mediaPath(value);
  return path ? `media:${path}` : value;
}

async function resolveMediaRows(rows) {
  const paths = new Set();
  for (const row of rows ?? []) {
    const coverPath = mediaPath(row.cover_url);
    if (coverPath) paths.add(coverPath);
    for (const photo of row.photos ?? []) {
      const photoPath = mediaPath(photo);
      if (photoPath) paths.add(photoPath);
    }
  }
  if (paths.size === 0) return mapRows(rows);

  const client = requireClient();
  const requested = [...paths];
  const { data, error } = await client.storage.from('media').createSignedUrls(requested, 3600);
  await assertNoError(error);
  const signed = new Map(requested.map((path, index) => [path, data?.[index]?.signedUrl ?? null]));
  const resolve = (value) => signed.get(mediaPath(value)) || value;
  return mapRows(rows).map((row) => ({
    ...row,
    cover_url: row.cover_url ? resolve(row.cover_url) : row.cover_url,
    photos: Array.isArray(row.photos) ? row.photos.map(resolve) : row.photos,
  }));
}

function mapRow(row) {
  if (!row) return row;
  return {
    ...row,
    rating: row.rating == null ? null : Number(row.rating),
    season_count: row.season_count == null ? null : Number(row.season_count),
    hours_played: row.hours_played == null ? null : Number(row.hours_played),
  };
}

function mapRows(rows) {
  return (rows ?? []).map(mapRow);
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

const MEDIA_FIELDS = [
  'title',
  'type',
  'cover_url',
  'rating',
  'note',
  'watched_date',
  'genre',
  'platform',
  'season_count',
  'hours_played',
];

const TRAVEL_FIELDS = [
  'title',
  'country',
  'city',
  'photos',
  'rating',
  'note',
  'travel_date',
];

const ACTIVITY_FIELDS = [
  'title',
  'category',
  'cover_url',
  'rating',
  'note',
  'activity_date',
  'location',
];

const THING_FIELDS = [
  'title',
  'category',
  'brand',
  'cover_url',
  'rating',
  'note',
  'item_date',
];

export const mediaApi = {
  async listByType(type) {
    const data = await runQuery((client) =>
      client
        .from('media_entries')
        .select('*')
        .eq('type', type)
        .order('watched_date', { ascending: false, nullsFirst: true })
        .order('created_at', { ascending: false }),
    );
    return resolveMediaRows(data);
  },

  async listCinema() {
    const data = await runQuery((client) =>
      client
        .from('media_entries')
        .select('*')
        .in('type', ['movie', 'documentary', 'series'])
        .order('watched_date', { ascending: false, nullsFirst: true })
        .order('created_at', { ascending: false }),
    );
    return resolveMediaRows(data);
  },

  async create(payload) {
    const data = await runQuery((client) =>
      client.from('media_entries').insert(pick(payload, MEDIA_FIELDS)).select().single(),
    );
    return (await resolveMediaRows([data]))[0];
  },

  async update(id, payload) {
    const data = await runQuery((client) =>
      client.from('media_entries').update(pick(payload, MEDIA_FIELDS)).eq('id', id).select().single(),
    );
    return (await resolveMediaRows([data]))[0];
  },

  async remove(id) {
    await runQuery((client) => client.from('media_entries').delete().eq('id', id));
  },
};

export const travelApi = {
  async list() {
    const data = await runQuery((client) =>
      client
        .from('travel_entries')
        .select('*')
        .order('travel_date', { ascending: false, nullsFirst: true })
        .order('created_at', { ascending: false }),
    );
    return resolveMediaRows(data);
  },

  async create(payload) {
    const data = await runQuery((client) =>
      client.from('travel_entries').insert(pick(payload, TRAVEL_FIELDS)).select().single(),
    );
    return (await resolveMediaRows([data]))[0];
  },

  async update(id, payload) {
    const data = await runQuery((client) =>
      client.from('travel_entries').update(pick(payload, TRAVEL_FIELDS)).eq('id', id).select().single(),
    );
    return (await resolveMediaRows([data]))[0];
  },

  async remove(id) {
    await runQuery((client) => client.from('travel_entries').delete().eq('id', id));
  },
};

export const activityApi = {
  async list() {
    const data = await runQuery((client) =>
      client
        .from('activity_entries')
        .select('*')
        .order('activity_date', { ascending: false, nullsFirst: true })
        .order('created_at', { ascending: false }),
    );
    return resolveMediaRows(data);
  },

  async create(payload) {
    const data = await runQuery((client) =>
      client.from('activity_entries').insert(pick(payload, ACTIVITY_FIELDS)).select().single(),
    );
    return (await resolveMediaRows([data]))[0];
  },

  async update(id, payload) {
    const data = await runQuery((client) =>
      client
        .from('activity_entries')
        .update(pick(payload, ACTIVITY_FIELDS))
        .eq('id', id)
        .select()
        .single(),
    );
    return (await resolveMediaRows([data]))[0];
  },

  async remove(id) {
    await runQuery((client) => client.from('activity_entries').delete().eq('id', id));
  },
};

export const thingApi = {
  async list() {
    const data = await runQuery((client) =>
      client
        .from('thing_entries')
        .select('*')
        .order('item_date', { ascending: false, nullsFirst: true })
        .order('created_at', { ascending: false }),
    );
    return resolveMediaRows(data);
  },

  async create(payload) {
    const data = await runQuery((client) =>
      client.from('thing_entries').insert(pick(payload, THING_FIELDS)).select().single(),
    );
    return (await resolveMediaRows([data]))[0];
  },

  async update(id, payload) {
    const data = await runQuery((client) =>
      client.from('thing_entries').update(pick(payload, THING_FIELDS)).eq('id', id).select().single(),
    );
    return (await resolveMediaRows([data]))[0];
  },

  async remove(id) {
    await runQuery((client) => client.from('thing_entries').delete().eq('id', id));
  },
};

const MAX_IMAGE_SIDE = 1600;
const IMAGE_QUALITY = 0.8;

// Уменьшает фото перед загрузкой, чтобы не забивать хранилище. При любой неудаче возвращает исходный файл.
async function compressImage(file) {
  if (!file.type?.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml') {
    return file;
  }
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', IMAGE_QUALITY));
    if (!blob || blob.size >= file.size) return file;
    const name = (file.name || 'image').replace(/\.[^.]+$/, '') + '.jpg';
    return new File([blob], name, { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

export async function uploadFile(originalFile) {
  const file = await compressImage(originalFile);
  const client = requireClient();
  const {
    data: { user },
    error: userError,
  } = await client.auth.getUser();
  await assertNoError(userError);
  if (!user) throw new Error('Нужно войти в аккаунт');

  const ext = file.name?.split('.').pop() || 'bin';
  const path = `${user.id}/${crypto.randomUUID()}.${ext}`;

  const { error: uploadError } = await client.storage.from('media').upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type || undefined,
  });
  await assertNoError(uploadError);

  const { data: signed, error: signedError } = await client.storage.from('media').createSignedUrl(path, 3600);
  await assertNoError(signedError);
  return signed.signedUrl;
}
