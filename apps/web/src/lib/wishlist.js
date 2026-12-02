import { createClient } from '@/lib/supabase/client';

const FIELDS = 'id, title, url, price, currency, category, priority, status, note, purchased_at, created_at, updated_at';

async function result(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

function payload(item) {
  return {
    title: item.title.trim(),
    url: item.url?.trim() || null,
    price: item.price === '' || item.price == null ? null : Number(item.price),
    currency: item.currency || 'RUB',
    category: item.category?.trim() || null,
    priority: Number(item.priority || 2),
    status: item.status || 'wanted',
    note: item.note?.trim() || null,
    purchased_at: item.status === 'purchased' ? (item.purchased_at || new Date().toISOString().slice(0, 10)) : null,
  };
}

export const wishlistApi = {
  list: () => result(createClient().from('wishlist_items').select(FIELDS).order('priority', { ascending: false }).order('created_at', { ascending: false })),
  create: (item) => result(createClient().from('wishlist_items').insert(payload(item)).select(FIELDS).single()),
  update: (id, item) => result(createClient().from('wishlist_items').update(payload(item)).eq('id', id).select(FIELDS).single()),
  remove: (id) => result(createClient().from('wishlist_items').delete().eq('id', id)),
  setStatus: (id, status) => result(createClient().from('wishlist_items').update({ status, purchased_at: status === 'purchased' ? new Date().toISOString().slice(0, 10) : null }).eq('id', id).select(FIELDS).single()),
};
