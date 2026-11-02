import { createClient } from '@supabase/supabase-js';

/**
 * Только для фоновых server-to-server задач. Этот ключ никогда не попадает в
 * браузер и не используется в Server Components от имени пользователя.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!url || !serviceKey) {
    throw new Error('Для обработки обложек нужны NEXT_PUBLIC_SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY.');
  }

  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    // Обновление, сделанное для записи Claude, остаётся видимым в AI-истории.
    global: { headers: { 'x-lifera-actor': 'ai' } },
  });
}
