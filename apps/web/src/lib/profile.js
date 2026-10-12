import { createClient } from '@/lib/supabase/client';

/** Профиль текущего пользователя. Записи в profiles может не быть (старые аккаунты), тогда берём только почту. */
export const profileApi = {
  async get() {
    const client = createClient();
    const {
      data: { user },
    } = await client.auth.getUser();
    if (!user) return [];
    const { data, error } = await client
      .from('profiles')
      .select('display_name')
      .eq('id', user.id)
      .maybeSingle();
    if (error) throw error;
    return [{ display_name: data?.display_name ?? null, email: user.email ?? null }];
  },
};
