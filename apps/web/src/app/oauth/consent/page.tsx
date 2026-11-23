import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import ConsentActions from './ConsentActions';

export default async function ConsentPage({ searchParams }: { searchParams: Promise<{ authorization_id?: string }> }) {
  const authorizationId = (await searchParams).authorization_id;
  if (!authorizationId || !/^[a-zA-Z0-9_-]{1,200}$/.test(authorizationId)) return <main className="p-8">Ссылка авторизации недействительна.</main>;
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/oauth/consent?authorization_id=${authorizationId}`)}`);
  const { data, error } = await client.auth.oauth.getAuthorizationDetails(authorizationId);
  if (error || !data) return <main className="p-8">Не удалось проверить запрос авторизации. Вернитесь в ChatGPT и попробуйте снова.</main>;
  if (!('authorization_id' in data)) redirect(data.redirect_url);
  return <main className="mx-auto max-w-xl p-6 sm:py-16"><section className="h-glass space-y-4 p-6"><h1 className="text-2xl font-medium">Подключение к LIFERA</h1><p><strong>{data.client.name}</strong> запрашивает доступ к вашему аккаунту.</p><p className="h-sub text-sm">Адрес возврата: {data.redirect_uri}</p><p className="h-sub text-sm">Запрошенные разрешения: {data.scope || 'нет'}</p><p className="h-sub text-sm">При включённом доступе ИИ приложение сможет читать и добавлять записи дневника здоровья. Проверьте название приложения перед подтверждением.</p><ConsentActions authorizationId={authorizationId} clientId={data.client.id} /></section></main>;
}
