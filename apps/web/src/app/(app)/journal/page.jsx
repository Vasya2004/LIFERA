'use client';

import { useMemo, useRef, useState } from 'react';
import {
  BookOpenText,
  CalendarDays,
  Check,
  ChevronRight,
  Flame,
  LoaderCircle,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useJournalEntries, clearJournalCache } from '@/hooks/useJournal';
import { journalApi } from '@/lib/journal';
import {
  JOURNAL_MOODS,
  countWords,
  formatJournalDate,
  journalStats,
  promptForDate,
  recentDays,
} from '@/lib/journal-insights';
import { todayISO } from '@/lib/doit-dates';
import { BUTTON, BUTTON_SIZE, INPUT_CLASS } from '@/components/ui/styles';

function moodByValue(value) {
  return JOURNAL_MOODS.find((mood) => mood.value === value) ?? null;
}

function dayLabel(iso) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('ru-RU', { weekday: 'short' }).replace('.', '');
}

export default function JournalPage() {
  const today = todayISO();
  const query = useJournalEntries();
  const entries = useMemo(() => query.data ?? [], [query.data]);
  const [selectedDate, setSelectedDate] = useState(today);
  const [draftState, setDraftState] = useState(null);
  const [search, setSearch] = useState('');
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const editorRef = useRef(null);

  const selectedEntry = entries.find((entry) => entry.occurred_on === selectedDate) ?? null;
  const draftKey = `${selectedDate}:${selectedEntry?.id ?? 'new'}:${selectedEntry?.updated_at ?? ''}`;
  const draft = draftState?.key === draftKey
    ? draftState
    : { key: draftKey, title: selectedEntry?.title ?? '', body: selectedEntry?.body ?? '', mood: selectedEntry?.mood ?? null };
  const { title, body, mood } = draft;
  const stats = useMemo(() => journalStats(entries, today), [entries, today]);
  const days = useMemo(() => recentDays(today), [today]);
  const entryDates = useMemo(() => new Set(entries.map((entry) => entry.occurred_on)), [entries]);
  const normalizedSearch = search.trim().toLocaleLowerCase('ru-RU');
  const visibleEntries = useMemo(
    () =>
      entries.filter((entry) => {
        if (!normalizedSearch) return true;
        return `${entry.title ?? ''} ${entry.body ?? ''}`.toLocaleLowerCase('ru-RU').includes(normalizedSearch);
      }),
    [entries, normalizedSearch],
  );

  function updateDraft(patch) {
    setDraftState({ ...draft, ...patch });
  }

  function selectDate(date) {
    setSelectedDate(date);
    setDraftState(null);
    setStatus('idle');
    setError('');
  }

  async function save(event) {
    event.preventDefault();
    if (!body.trim()) {
      setError('Напишите хотя бы одну мысль, чтобы сохранить запись.');
      return;
    }
    setPending(true);
    setError('');
    try {
      const payload = { title, body, mood, occurred_on: selectedDate, tags: [] };
      if (selectedEntry) await journalApi.update(selectedEntry.id, payload);
      else await journalApi.create(payload);
      clearJournalCache();
      query.refetch();
      setStatus('saved');
    } catch (saveError) {
      console.error('Journal save failed:', saveError);
      setError('Не удалось сохранить запись. Проверьте соединение и попробуйте ещё раз.');
    } finally {
      setPending(false);
    }
  }

  async function remove() {
    if (!selectedEntry || !window.confirm('Удалить эту дневниковую запись? Отменить действие будет нельзя.')) return;
    setPending(true);
    setError('');
    try {
      await journalApi.remove(selectedEntry.id);
      clearJournalCache();
      query.refetch();
      setDraftState(null);
      setStatus('idle');
    } catch (removeError) {
      console.error('Journal delete failed:', removeError);
      setError('Не удалось удалить запись. Попробуйте ещё раз.');
    } finally {
      setPending(false);
    }
  }

  function openEntry(date) {
    selectDate(date);
    window.requestAnimationFrame(() => editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  return (
    <div className="mx-auto max-w-[92rem]">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="h-sub mb-1 text-xs font-medium uppercase tracking-[0.16em]">Личное пространство</p>
          <h1 className="text-[30px] font-medium leading-tight tracking-tight sm:text-[36px]">Дневник</h1>
          <p className="h-sub mt-1 max-w-xl text-sm">Мысли, чувства и детали дня — без оценок и лишней структуры.</p>
        </div>
        {selectedDate !== today && (
          <button type="button" onClick={() => selectDate(today)} className={`${BUTTON.secondary} ${BUTTON_SIZE.sm}`}>
            Сегодня
          </button>
        )}
      </header>

      {query.isError ? (
        <div className="h-glass mb-5 p-5" role="alert">
          <p className="text-sm text-[var(--h-danger)]">Не удалось загрузить дневник.</p>
          <button type="button" onClick={query.refetch} className={`${BUTTON.secondary} ${BUTTON_SIZE.sm} mt-3`}>Повторить</button>
        </div>
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(18rem,0.75fr)]">
          <form ref={editorRef} onSubmit={save} className="h-glass h-rise overflow-hidden p-5 sm:p-7">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="h-tile"><CalendarDays size={17} /></span>
                  <div>
                    <p className="text-lg font-medium capitalize">{selectedDate === today ? 'Сегодня' : formatJournalDate(selectedDate, false)}</p>
                    <p className="h-sub text-xs capitalize">{selectedDate === today ? formatJournalDate(selectedDate) : selectedDate}</p>
                  </div>
                </div>
              </div>
              <input
                type="date"
                value={selectedDate}
                max={today}
                onChange={(event) => selectDate(event.target.value)}
                aria-label="Дата записи"
                className="h-chip min-h-10 px-3 py-2 text-xs"
              />
            </div>

            <div className="mb-5 rounded-2xl border border-[var(--h-border)] bg-[var(--h-chip)] p-4">
              <p className="h-sub mb-1 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.12em]"><Sparkles size={14} /> Вопрос дня</p>
              <p className="text-sm leading-relaxed">{promptForDate(selectedDate)}</p>
            </div>

            <label className="mb-4 block">
              <span className="sr-only">Название записи</span>
              <input
                value={title}
                maxLength={120}
                onChange={(event) => { updateDraft({ title: event.target.value }); setStatus('idle'); }}
                placeholder="Название — необязательно"
                className={`${INPUT_CLASS} !rounded-2xl !px-4 !py-3 text-base font-medium`}
              />
            </label>

            <label className="block">
              <span className="sr-only">Мысли за день</span>
              <textarea
                value={body}
                maxLength={50000}
                onChange={(event) => { updateDraft({ body: event.target.value }); setStatus('idle'); setError(''); }}
                placeholder="Что произошло? Что вы почувствовали? О чём хочется помнить…"
                rows={11}
                className={`${INPUT_CLASS} min-h-[18rem] resize-y !rounded-2xl !px-4 !py-4 leading-7`}
              />
            </label>

            <fieldset className="mt-5">
              <legend className="h-sub mb-2 text-xs font-medium">Как прошёл день? <span className="font-normal">Необязательно</span></legend>
              <div className="grid grid-cols-5 gap-2">
                {JOURNAL_MOODS.map((item) => {
                  const active = mood === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => { updateDraft({ mood: active ? null : item.value }); setStatus('idle'); }}
                      aria-pressed={active}
                      aria-label={item.label}
                      title={item.label}
                      className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl border text-xl transition-[background-color,border-color,transform] active:scale-95 ${active ? 'border-[var(--h-accent)] bg-[color-mix(in_srgb,var(--h-accent)_14%,transparent)]' : 'border-[var(--h-border)] bg-[var(--h-chip)] hover:bg-[var(--h-raise)]'}`}
                    >
                      <span aria-hidden="true">{item.emoji}</span>
                      <span className="h-sub hidden text-[9px] sm:block">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {error && <p className="mt-4 text-sm text-[var(--h-danger)]" role="alert">{error}</p>}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--h-border)] pt-5">
              <p className="h-sub text-xs">{countWords(body)} слов · запись видна только вам</p>
              <div className="flex items-center gap-2">
                {selectedEntry && (
                  <button type="button" onClick={remove} disabled={pending} aria-label="Удалить запись" title="Удалить запись" className={`${BUTTON.ghost} h-10 w-10`}>
                    <Trash2 size={16} />
                  </button>
                )}
                {status === 'saved' && <span className="flex items-center gap-1 text-xs text-[var(--h-ok)]"><Check size={14} /> Сохранено</span>}
                <button type="submit" disabled={pending || !body.trim()} className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}>
                  {pending && <LoaderCircle size={16} className="animate-spin" />}
                  {selectedEntry ? 'Сохранить' : 'Добавить запись'}
                </button>
              </div>
            </div>
          </form>

          <aside className="grid gap-5">
            <section className="h-glass h-rise p-5 [animation-delay:80ms]">
              <div className="mb-4 flex items-center gap-2"><Flame size={18} className="h-accent" /><h2 className="font-medium">Ритм дневника</h2></div>
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl bg-[var(--h-chip)] p-3"><p className="text-2xl font-light">{stats.streak}</p><p className="h-sub mt-1 text-[10px]">дней подряд</p></div>
                <div className="rounded-2xl bg-[var(--h-chip)] p-3"><p className="text-2xl font-light">{stats.thisMonth}</p><p className="h-sub mt-1 text-[10px]">в этом месяце</p></div>
                <div className="rounded-2xl bg-[var(--h-chip)] p-3"><p className="text-2xl font-light">{stats.total}</p><p className="h-sub mt-1 text-[10px]">всего записей</p></div>
              </div>
              <div className="mt-5 grid grid-cols-7 gap-1.5" aria-label="Последние семь дней">
                {days.map((date) => {
                  const filled = entryDates.has(date);
                  const active = date === selectedDate;
                  return (
                    <button key={date} type="button" onClick={() => openEntry(date)} aria-label={formatJournalDate(date)} className={`flex min-w-0 flex-col items-center gap-2 rounded-xl py-2 text-[10px] transition-colors ${active ? 'bg-[var(--h-pill-bg)] text-[var(--h-pill-text)]' : 'hover:bg-[var(--h-chip)]'}`}>
                      <span className={active ? 'opacity-70' : 'h-sub'}>{dayLabel(date)}</span>
                      <span className={`h-2 w-2 rounded-full ${filled ? 'bg-[var(--h-accent)]' : active ? 'bg-current opacity-40' : 'bg-[var(--h-dim)]'}`} />
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="h-glass h-rise p-5 [animation-delay:140ms]">
              <div className="mb-3 flex items-center gap-2"><BookOpenText size={18} /><h2 className="font-medium">Небольшая подсказка</h2></div>
              <p className="h-sub text-sm leading-relaxed">Не обязательно подводить идеальный итог. Иногда одной честной фразы достаточно, чтобы заметить день.</p>
              {stats.words > 0 && <p className="mt-4 text-xs"><span className="text-lg font-light">{stats.words.toLocaleString('ru-RU')}</span> <span className="h-sub">слов уже сохранено</span></p>}
            </section>
          </aside>
        </div>
      )}

      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-medium">История</h2>
            <p className="h-sub mt-0.5 text-xs">Возвращайтесь к прошлым мыслям, когда захочется.</p>
          </div>
          <label className="h-chip flex min-h-10 w-full items-center px-3 sm:w-72">
            <Search size={15} className="h-sub shrink-0" />
            <span className="sr-only">Поиск по дневнику</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Найти в дневнике" className="w-full !border-0 !bg-transparent text-sm outline-none" />
          </label>
        </div>

        {query.isLoading ? (
          <div className="h-glass flex min-h-36 items-center justify-center gap-2 p-5"><LoaderCircle size={17} className="animate-spin" /><span className="h-sub text-sm">Загрузка записей…</span></div>
        ) : visibleEntries.length === 0 ? (
          <div className="h-glass p-6"><p className="h-sub text-sm">{search ? 'По этому запросу ничего не найдено.' : 'Первая запись появится здесь после сохранения.'}</p></div>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {visibleEntries.map((entry) => {
              const entryMood = moodByValue(entry.mood);
              return (
                <li key={entry.id}>
                  <button type="button" onClick={() => openEntry(entry.occurred_on)} className="h-glass group flex h-full min-h-44 w-full flex-col p-5 text-left transition-transform hover:-translate-y-0.5">
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <div>
                        <p className="h-sub text-[10px] font-medium uppercase tracking-[0.1em] capitalize">{formatJournalDate(entry.occurred_on, false)}</p>
                        <h3 className="mt-1 line-clamp-1 font-medium">{entry.title || 'Без названия'}</h3>
                      </div>
                      {entryMood && <span className="text-xl" title={entryMood.label}>{entryMood.emoji}</span>}
                    </div>
                    <p className="h-sub line-clamp-3 flex-1 whitespace-pre-line text-sm leading-relaxed">{entry.body}</p>
                    <span className="mt-4 flex items-center justify-between border-t border-[var(--h-border)] pt-3 text-xs">
                      <span className="h-sub">{countWords(entry.body)} слов</span>
                      <span className="flex items-center gap-1 font-medium">Открыть <ChevronRight size={14} className="transition-transform group-hover:translate-x-0.5" /></span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
