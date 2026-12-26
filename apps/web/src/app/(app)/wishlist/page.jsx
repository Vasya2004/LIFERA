'use client';

import { useMemo, useState } from 'react';
import { Check, ExternalLink, Gift, LoaderCircle, Pencil, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import SegmentedTabs from '@/components/ui/SegmentedTabs';
import { BUTTON, BUTTON_SIZE, INPUT_CLASS } from '@/components/ui/styles';
import { clearWishlistCache, useWishlist } from '@/hooks/useWishlist';
import { wishlistApi } from '@/lib/wishlist';
import { formatWishPrice, wishHost, WISHLIST_CATEGORIES, WISHLIST_PRIORITIES, WISHLIST_STATUSES } from '@/lib/wishlist-catalog';

const EMPTY = { title: '', url: '', price: '', currency: 'RUB', category: '', priority: 2, status: 'wanted', note: '' };

function WishForm({ item, onClose, onSaved }) {
  const [draft, setDraft] = useState(item ? { ...EMPTY, ...item, price: item.price ?? '' } : EMPTY);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const patch = (value) => setDraft((current) => ({ ...current, ...value }));

  async function save(event) {
    event.preventDefault();
    if (!draft.title.trim()) return setError('Добавьте название желания.');
    setPending(true); setError('');
    try {
      if (item) await wishlistApi.update(item.id, draft); else await wishlistApi.create(draft);
      clearWishlistCache(); onSaved();
    } catch (saveError) {
      console.error('Wishlist save failed:', saveError);
      setError('Не удалось сохранить желание. Проверьте поля и попробуйте ещё раз.');
    } finally { setPending(false); }
  }

  async function remove() {
    if (!item || !window.confirm('Удалить это желание? Отменить действие будет нельзя.')) return;
    setPending(true);
    try { await wishlistApi.remove(item.id); clearWishlistCache(); onSaved(); }
    catch (removeError) { console.error(removeError); setError('Не удалось удалить желание.'); setPending(false); }
  }

  return (
    <form onSubmit={save} className="grid gap-4">
      <label><span className="h-sub mb-1.5 block text-xs">Название</span><input autoFocus required maxLength={160} value={draft.title} onChange={(e) => patch({ title: e.target.value })} placeholder="Например, поездка в Исландию" className={INPUT_CLASS} /></label>
      <label><span className="h-sub mb-1.5 block text-xs">Ссылка</span><input type="url" maxLength={2048} value={draft.url ?? ''} onChange={(e) => patch({ url: e.target.value })} placeholder="https://…" className={INPUT_CLASS} /></label>
      <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3">
        <label><span className="h-sub mb-1.5 block text-xs">Цена</span><input type="number" min="0" step="0.01" value={draft.price ?? ''} onChange={(e) => patch({ price: e.target.value })} placeholder="Необязательно" className={INPUT_CLASS} /></label>
        <label><span className="h-sub mb-1.5 block text-xs">Валюта</span><select value={draft.currency} onChange={(e) => patch({ currency: e.target.value })} className={INPUT_CLASS}><option>RUB</option><option>USD</option><option>EUR</option></select></label>
      </div>
      <label><span className="h-sub mb-1.5 block text-xs">Категория</span><input list="wishlist-categories" maxLength={80} value={draft.category ?? ''} onChange={(e) => patch({ category: e.target.value })} placeholder="Выберите или напишите свою" className={INPUT_CLASS} /><datalist id="wishlist-categories">{WISHLIST_CATEGORIES.map((category) => <option key={category} value={category} />)}</datalist></label>
      <fieldset><legend className="h-sub mb-2 text-xs">Приоритет</legend><div className="grid grid-cols-3 gap-2">{WISHLIST_PRIORITIES.map((priority) => <button key={priority.value} type="button" onClick={() => patch({ priority: priority.value })} className={`min-h-10 rounded-xl border px-2 text-xs transition-colors ${draft.priority === priority.value ? 'border-[var(--h-accent)] bg-[color-mix(in_srgb,var(--h-accent)_13%,transparent)]' : 'border-[var(--h-border)] bg-[var(--h-chip)]'}`}>{priority.label}</button>)}</div></fieldset>
      {item && <label><span className="h-sub mb-1.5 block text-xs">Статус</span><select value={draft.status} onChange={(e) => patch({ status: e.target.value })} className={INPUT_CLASS}>{WISHLIST_STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}</select></label>}
      <label><span className="h-sub mb-1.5 block text-xs">Заметка</span><textarea rows={4} maxLength={5000} value={draft.note ?? ''} onChange={(e) => patch({ note: e.target.value })} placeholder="Почему это важно, размер, цвет или другие детали" className={`${INPUT_CLASS} resize-y`} /></label>
      {error && <p role="alert" className="text-sm text-[var(--h-danger)]">{error}</p>}
      <div className="flex items-center justify-between gap-3 border-t border-[var(--h-border)] pt-4">
        {item ? <button type="button" onClick={remove} disabled={pending} className={`${BUTTON.ghost} h-10 w-10`} aria-label="Удалить"><Trash2 size={16} /></button> : <span />}
        <div className="flex gap-2"><button type="button" onClick={onClose} className={`${BUTTON.secondary} ${BUTTON_SIZE.md}`}>Отмена</button><button disabled={pending} className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}>{pending && <LoaderCircle size={15} className="animate-spin" />}{item ? 'Сохранить' : 'Добавить'}</button></div>
      </div>
    </form>
  );
}

export default function WishlistPage() {
  const query = useWishlist();
  const items = useMemo(() => query.data ?? [], [query.data]);
  const [tab, setTab] = useState('wanted');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [modal, setModal] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const categories = useMemo(() => [...new Set(items.map((item) => item.category).filter(Boolean))], [items]);
  const filtered = useMemo(() => items.filter((item) => item.status === tab && (category === 'all' || item.category === category) && `${item.title} ${item.note ?? ''} ${item.category ?? ''}`.toLocaleLowerCase('ru-RU').includes(search.trim().toLocaleLowerCase('ru-RU'))), [items, tab, category, search]);
  const wanted = items.filter((item) => item.status === 'wanted');
  const stats = { wanted: wanted.length, priority: wanted.filter((item) => item.priority === 3).length, purchased: items.filter((item) => item.status === 'purchased').length };

  async function setStatus(item, status) {
    setBusyId(item.id);
    try { await wishlistApi.setStatus(item.id, status); clearWishlistCache(); query.refetch(); }
    finally { setBusyId(null); }
  }

  function closeAndRefresh() { setModal(null); query.refetch(); }

  return (
    <div className="mx-auto max-w-[92rem]">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><p className="h-sub mb-1 text-xs font-medium uppercase tracking-[0.16em]">Мои желания</p><h1 className="text-[30px] font-medium leading-tight tracking-tight sm:text-[36px]">Вишлист</h1><p className="h-sub mt-1 max-w-xl text-sm">Место для вещей, впечатлений и идей, которые хочется осуществить.</p></div>
        <button type="button" onClick={() => setModal({})} className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}><Plus size={16} />Добавить желание</button>
      </header>

      <section className="mb-5 grid gap-3 sm:grid-cols-3">
        {[['Хочу', stats.wanted, Gift], ['Очень хочу', stats.priority, Sparkles], ['Исполнено', stats.purchased, Check]].map(([label, value, Icon], index) => <div key={label} className={`h-glass h-rise flex items-center gap-4 p-4 [animation-delay:${index * 50}ms]`}><span className="h-tile"><Icon size={18} /></span><div><p className="text-2xl font-light">{value}</p><p className="h-sub text-xs">{label}</p></div></div>)}
      </section>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <SegmentedTabs activeKey={tab} onChange={setTab} items={WISHLIST_STATUSES.map((item) => ({ key: item.value, label: item.label }))} />
        <label className="h-chip flex min-h-11 min-w-0 flex-1 items-center px-3 sm:min-w-64"><Search size={16} className="h-sub shrink-0" /><span className="sr-only">Поиск</span><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Найти желание" className="w-full appearance-none !border-0 !bg-transparent text-sm shadow-none outline-none" /></label>
      </div>
      {categories.length > 0 && <div className="mb-5 flex gap-2 overflow-x-auto pb-1"><button onClick={() => setCategory('all')} className={`h-chip shrink-0 px-3 py-2 text-xs ${category === 'all' ? 'bg-[var(--h-pill-bg)] text-[var(--h-pill-text)]' : ''}`}>Все категории</button>{categories.map((name) => <button key={name} onClick={() => setCategory(name)} className={`h-chip shrink-0 px-3 py-2 text-xs ${category === name ? 'bg-[var(--h-pill-bg)] text-[var(--h-pill-text)]' : ''}`}>{name}</button>)}</div>}

      {query.isLoading ? <div className="h-glass flex min-h-48 items-center justify-center"><LoaderCircle className="animate-spin" /></div> : query.isError ? <div className="h-glass p-6"><p className="text-sm text-[var(--h-danger)]">Не удалось загрузить вишлист.</p><button onClick={query.refetch} className={`${BUTTON.secondary} ${BUTTON_SIZE.sm} mt-3`}>Повторить</button></div> : filtered.length === 0 ? <div className="h-glass flex min-h-64 flex-col items-center justify-center p-8 text-center"><span className="h-tile mb-4"><Gift size={20} /></span><h2 className="font-medium">{items.length ? 'Ничего не найдено' : 'Первое желание ждёт вас'}</h2><p className="h-sub mt-1 max-w-sm text-sm">{items.length ? 'Попробуйте другой запрос или фильтр.' : 'Сохраните идею сейчас, чтобы не потерять её позже.'}</p>{!items.length && <button onClick={() => setModal({})} className={`${BUTTON.primary} ${BUTTON_SIZE.sm} mt-4`}><Plus size={15} />Добавить желание</button>}</div> : <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{filtered.map((item) => {
        const priority = WISHLIST_PRIORITIES.find((value) => value.value === item.priority);
        const host = wishHost(item.url);
        return <article key={item.id} className="h-glass h-rise flex min-h-56 flex-col p-5">
          <div className="mb-4 flex items-start justify-between gap-3"><div className="min-w-0"><div className="mb-2 flex flex-wrap gap-2">{item.category && <span className="h-chip px-2.5 py-1 text-[10px]">{item.category}</span>}<span className={`rounded-full px-2.5 py-1 text-[10px] ${item.priority === 3 ? 'bg-[color-mix(in_srgb,var(--h-accent)_18%,transparent)] h-accent' : 'bg-[var(--h-chip)] h-sub'}`}>{priority?.label}</span></div><h2 className="text-lg font-medium leading-snug">{item.title}</h2></div><button type="button" onClick={() => setModal({ item })} aria-label="Изменить" className={`${BUTTON.ghost} h-9 w-9 shrink-0`}><Pencil size={15} /></button></div>
          {item.note && <p className="h-sub line-clamp-3 text-sm leading-relaxed">{item.note}</p>}
          <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-5"><div>{item.price != null && <p className="text-lg font-medium">{formatWishPrice(item.price, item.currency)}</p>}{host && <a href={item.url} target="_blank" rel="noreferrer" className="h-sub mt-1 flex items-center gap-1 text-xs hover:text-[var(--h-text)]">{host}<ExternalLink size={11} /></a>}</div>{item.status === 'wanted' && <button disabled={busyId === item.id} onClick={() => setStatus(item, 'purchased')} className={`${BUTTON.secondary} ${BUTTON_SIZE.sm}`}>{busyId === item.id ? <LoaderCircle size={14} className="animate-spin" /> : <Check size={14} />}Исполнено</button>}</div>
        </article>;
      })}</section>}

      <Modal open={modal != null} onClose={() => setModal(null)} title={modal?.item ? 'Изменить желание' : 'Новое желание'}>{modal && <WishForm item={modal.item} onClose={() => setModal(null)} onSaved={closeAndRefresh} />}</Modal>
    </div>
  );
}
