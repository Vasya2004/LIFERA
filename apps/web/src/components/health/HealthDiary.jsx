'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookHeart, Plus, Pencil, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { todayISO } from '@/lib/doit-dates';
import Modal from '@/components/ui/Modal';

const blank = () => ({ occurred_on: todayISO(), title: '', body: '' });
const inputClass = 'w-full rounded-xl border border-[var(--h-border)] bg-[var(--h-chip)] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[var(--h-accent)]';

export default function HealthDiary() {
  const [entries, setEntries] = useState([]);
  const [query, setQuery] = useState('');
  const [form, setForm] = useState(null);
  const [allowed, setAllowed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const client = createClient();
    const access = await client.from('health_diary_ai_access').select('enabled').maybeSingle();
    const rows = [];
    let failure = access.error;
    for (let from = 0; !failure; from += 500) {
      const result = await client.from('health_diary_entries').select('id,occurred_on,title,body,source,created_at').order('occurred_on', { ascending: false }).order('created_at', { ascending: false }).order('id', { ascending: false }).range(from, from + 499);
      if (result.error) { failure = result.error; break; }
      rows.push(...(result.data ?? []));
      if (!result.data || result.data.length < 500) break;
    }
    if (failure) setError('Не удалось загрузить дневник. Проверьте подключение и попробуйте снова.');
    else { setEntries(rows); setAllowed(access.data?.enabled === true); setError(''); }
    setLoading(false);
  }, []);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  async function save(event) {
    event.preventDefault();
    if (!form.title.trim() || !form.body.trim() || !form.occurred_on || busy) return;
    setBusy(true); setError('');
    const client = createClient();
    const values = { title: form.title.trim(), body: form.body.trim(), occurred_on: form.occurred_on };
    const result = form.id
      ? await client.from('health_diary_entries').update(values).eq('id', form.id).select('id').single()
      : await client.from('health_diary_entries').insert({ ...values, source: 'app' }).select('id').single();
    if (result.error) setError('Не удалось сохранить запись. Текст остался в форме — попробуйте ещё раз.');
    else { setForm(null); await load(); }
    setBusy(false);
  }
  async function remove(entry) {
    if (busy || !window.confirm('Удалить эту запись?')) return;
    setBusy(true); setError('');
    const { error: failure } = await createClient().from('health_diary_entries').delete().eq('id', entry.id).select('id').single();
    if (failure) setError('Не удалось удалить запись. Попробуйте ещё раз.');
    else await load();
    setBusy(false);
  }
  async function setAiAccess(enabled) {
    setBusy(true); setError('');
    const client = createClient();
    const { data: { user } } = await client.auth.getUser();
    if (!user) { setError('Войдите в аккаунт, чтобы изменить доступ.'); setBusy(false); return; }
    const existing = await client.from('health_diary_ai_access').select('user_id').eq('user_id', user.id).maybeSingle();
    if (existing.error) { setError('Не удалось изменить доступ. Попробуйте ещё раз.'); setBusy(false); return; }
    const { error: failure } = existing.data
      ? await client.from('health_diary_ai_access').update({ enabled }).eq('user_id', user.id)
      : await client.from('health_diary_ai_access').insert({ user_id: user.id, enabled });
    if (failure) setError('Не удалось изменить доступ. Попробуйте ещё раз.');
    else setAllowed(enabled);
    setBusy(false);
  }
  const normalized = query.trim().toLocaleLowerCase('ru');
  const shown = normalized ? entries.filter((item) => `${item.title}\n${item.body}`.toLocaleLowerCase('ru').includes(normalized)) : entries;

  return <div className="mx-auto max-w-3xl space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><Link href="/health" className="h-sub inline-flex items-center gap-1 text-sm"><ArrowLeft size={15} /> Здоровье</Link><h1 className="mt-2 text-[28px] font-medium sm:text-[32px]">Дневник здоровья</h1><p className="h-sub mt-1 text-sm">Симптомы, самочувствие и другие наблюдения — в одном месте.</p></div>
      <button type="button" className="h-chip px-4 py-2 text-sm font-medium" onClick={() => { setError(''); setForm(blank()); }}><Plus size={16} /> Добавить запись</button>
    </header>
    <div className="h-glass space-y-3 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-medium">Доступ ChatGPT</p><p className="h-sub mt-1 text-sm">Разрешает подключённому ИИ читать и добавлять записи дневника.</p></div><button type="button" role="switch" aria-checked={allowed} disabled={busy || loading} onClick={() => void setAiAccess(!allowed)} className="h-chip px-4 py-2 text-sm">{allowed ? 'Включён' : 'Выключен'}</button></div><details className="h-sub text-sm"><summary className="cursor-pointer">Как подключить ChatGPT</summary><ol className="mt-2 list-decimal space-y-1 pl-5"><li>Включите доступ выше.</li><li>В ChatGPT на компьютере откройте настройки плагинов и добавьте свой MCP-сервер с адресом <code className="break-all">https://lifera.app/api/health-diary/mcp</code>.</li><li>Войдите в LIFERA и подтвердите подключение, затем выберите плагин в диалоге «Врач».</li></ol></details></div>
    <input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Поиск по дневнику" placeholder="Поиск по записям" className={inputClass} />
    {error && <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm text-[var(--h-danger)]">{error}</p>}
    {loading ? <p className="h-sub text-sm">Загружаем записи…</p> : shown.length === 0 ? <div className="h-glass p-6 text-center"><BookHeart className="mx-auto mb-3" size={24} /><p>{query ? 'Записи не найдены' : 'Здесь появятся ваши записи'}</p><p className="h-sub mt-1 text-sm">{query ? 'Попробуйте другой запрос.' : 'Запишите, что вы заметили сегодня.'}</p></div> : <ul className="space-y-3">{shown.map((entry) => <li key={entry.id} className="h-glass p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="h-sub text-xs">{new Date(`${entry.occurred_on}T12:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}{entry.source === 'ai' ? ' · добавлено через ИИ' : ''}</p><h2 className="mt-1 font-medium break-words">{entry.title}</h2></div><div className="flex gap-1"><button type="button" aria-label="Изменить запись" onClick={() => setForm(entry)} className="h-chip p-2"><Pencil size={15} /></button><button type="button" aria-label="Удалить запись" disabled={busy} onClick={() => void remove(entry)} className="h-chip p-2"><Trash2 size={15} /></button></div></div><p className="h-sub mt-3 whitespace-pre-wrap break-words text-sm">{entry.body}</p></li>)}</ul>}
    <Modal open={form !== null} onClose={() => !busy && setForm(null)} title={form?.id ? 'Изменить запись' : 'Новая запись'}>{form && <form onSubmit={save} className="space-y-4"><label className="block space-y-1 text-sm"><span>Дата</span><input className={inputClass} type="date" required value={form.occurred_on} onChange={(e) => setForm({ ...form, occurred_on: e.target.value })} /></label><label className="block space-y-1 text-sm"><span>Название</span><input className={inputClass} maxLength={160} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Например, боль в руке" /></label><label className="block space-y-1 text-sm"><span>Что вы заметили</span><textarea className={inputClass} maxLength={10000} rows={5} required value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="Опишите своими словами" /></label>{error && <p role="alert" className="text-sm text-[var(--h-danger)]">{error}</p>}<button disabled={busy} type="submit" className="h-chip w-full justify-center px-4 py-3 font-medium">{busy ? 'Сохраняем…' : 'Сохранить'}</button></form>}</Modal>
  </div>;
}
