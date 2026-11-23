'use client';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export default function ConsentActions({ authorizationId, clientId }: { authorizationId: string; clientId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function decide(approve: boolean) {
    setBusy(true); setError('');
    const client = createClient();
    if (approve) {
      const { data: { user } } = await client.auth.getUser();
      if (!user) { setError('Сессия завершилась. Войдите в LIFERA и повторите подключение.'); setBusy(false); return; }
      const { data, error: accessError } = await client.from('health_diary_ai_access').update({ oauth_client_id: clientId }).eq('user_id', user.id).eq('enabled', true).select('user_id').maybeSingle();
      if (accessError || !data) { setError('Сначала включите доступ ChatGPT в дневнике здоровья LIFERA, затем повторите подключение.'); setBusy(false); return; }
    }
    const oauth = client.auth.oauth;
    const result = approve ? await oauth.approveAuthorization(authorizationId, { skipBrowserRedirect: true }) : await oauth.denyAuthorization(authorizationId, { skipBrowserRedirect: true });
    if (result.error || !result.data?.redirect_url) { setError('Не удалось завершить подключение. Попробуйте ещё раз.'); setBusy(false); return; }
    window.location.assign(result.data.redirect_url);
  }
  return <div className="space-y-3">{error && <p role="alert" className="text-sm text-red-500">{error}</p>}<div className="flex gap-3"><button disabled={busy} type="button" onClick={() => void decide(true)} className="h-chip px-4 py-2">Разрешить</button><button disabled={busy} type="button" onClick={() => void decide(false)} className="h-chip px-4 py-2">Отказать</button></div></div>;
}
