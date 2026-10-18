"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, Archive, ArrowLeft, BarChart3, CalendarDays, Check, CheckCircle2, Flame, MoreHorizontal, Pencil, Trophy } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { BUTTON, BUTTON_SIZE, INPUT_CLASS } from "@/components/ui/styles";
import { createClient } from "@/lib/supabase/client";
import type { DailyHabit, DailyHabitLog } from "@/lib/doit/database.types";
import { WEEKDAY_LABELS } from "@/lib/doit-dates";
import { HABIT_PALETTE, addDaysISO, habitColorFor } from "@/lib/habitly";
import { completionRate, habitStats, heatmapDays, isScheduledISO, monthGrid, periodStartISO } from "@/lib/habit-detail-stats";
import { haptic } from "@/lib/native";
import { executeOrQueue } from "@/lib/offline/operations";
import { readSnapshot, writeSnapshot } from "@/lib/offline/idb";

type RatePeriod = "week" | "month" | "all";
const PERIOD_LABELS: Record<RatePeriod, string> = { week: "Неделя", month: "Месяц", all: "Всё время" };
const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0];

function scheduleText(weekdays: readonly number[]) {
  if (weekdays.length === 7) return "Каждый день";
  return MONDAY_FIRST.filter((day) => weekdays.includes(day)).map((day) => WEEKDAY_LABELS[day]).join(", ");
}

function dateTitle(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

function monthTitle(monthISO: string) {
  return new Date(`${monthISO}-01T00:00:00Z`).toLocaleDateString("ru-RU", { month: "long", year: "numeric", timeZone: "UTC" });
}

function shiftMonth(monthISO: string, amount: number) {
  const [year, month] = monthISO.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + amount, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function StatTile({ icon: Icon, value, label, gradient }: { icon: typeof Flame; value: string; label: string; gradient: string }) {
  return (
    <div className="rounded-[20px] border border-[var(--h-border)] bg-[color-mix(in_srgb,var(--h-raise)_72%,transparent)] p-3.5">
      <Icon size={16} aria-hidden="true" style={{ color: "var(--habit-start)" }} />
      <p className="mt-2 text-[26px] font-light leading-none">{value}</p>
      <p className="h-sub mt-1.5 text-[10px]">{label}</p>
      <span className="sr-only">{gradient}</span>
    </div>
  );
}

export default function HabitDetailView({
  initialHabit,
  initialLogs,
  today,
  userId,
}: {
  initialHabit: DailyHabit;
  initialLogs: DailyHabitLog[];
  today: string;
  userId: string | null;
}) {
  const supabase = createClient();
  const router = useRouter();
  const [habit, setHabit] = useState(initialHabit);
  const [logs, setLogs] = useState(initialLogs);
  const [period, setPeriod] = useState<RatePeriod>("month");
  const [visibleMonth, setVisibleMonth] = useState(today.slice(0, 7));
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [dayDone, setDayDone] = useState(false);
  const [dayNote, setDayNote] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState(habit.title);
  const [draftIcon, setDraftIcon] = useState(habit.icon ?? "");
  const [draftDescription, setDraftDescription] = useState(habit.description ?? "");
  const [draftWeekdays, setDraftWeekdays] = useState<number[]>(habit.weekdays);
  const [draftColor, setDraftColor] = useState(habit.color);
  const [offlineHydrated, setOfflineHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!userId) return;
    void Promise.all([
      readSnapshot<DailyHabit>(`habit:${initialHabit.id}`, userId),
      readSnapshot<DailyHabitLog[]>(`habit:${initialHabit.id}:logs`, userId),
    ]).then(([cachedHabit, cachedLogs]) => {
      if (cancelled) return;
      if (cachedHabit) setHabit(cachedHabit);
      if (cachedLogs) setLogs(cachedLogs);
      setOfflineHydrated(true);
    }).catch(() => {
      setOfflineHydrated(true);
    });
    return () => { cancelled = true; };
  }, [initialHabit.id, userId]);

  useEffect(() => {
    if (!userId || !offlineHydrated) return;
    void writeSnapshot(`habit:${habit.id}`, habit, userId);
  }, [habit, offlineHydrated, userId]);

  useEffect(() => {
    if (!userId || !offlineHydrated) return;
    void writeSnapshot(`habit:${habit.id}:logs`, logs, userId);
  }, [habit.id, logs, offlineHydrated, userId]);

  const color = habitColorFor(habit.color);
  const gradient = `linear-gradient(135deg, ${color.start}, ${color.end})`;
  const completedDates = useMemo(() => new Set(logs.map((log) => log.log_date)), [logs]);
  const statsInput = useMemo(() => ({ createdAt: habit.created_at, weekdays: habit.weekdays, completedDates, today }), [habit, completedDates, today]);
  const stats = useMemo(() => habitStats(statsInput), [statsInput]);
  const rate = useMemo(() => completionRate(statsInput, periodStartISO(period, today, habit.created_at), today), [habit.created_at, period, statsInput, today]);
  const heat = useMemo(() => heatmapDays(today, 20), [today]);
  const calendarDays = useMemo(() => monthGrid(visibleMonth), [visibleMonth]);
  const chartDays = useMemo(() => Array.from({ length: 30 }, (_, index) => addDaysISO(today, index - 29)), [today]);

  function openDay(day: string) {
    if (day > today) return;
    const existing = logs.find((log) => log.log_date === day);
    setSelectedDay(day);
    setDayDone(Boolean(existing));
    setDayNote(existing?.note ?? "");
    setError(null);
    haptic("light");
  }

  async function saveDay() {
    if (!selectedDay || !userId) return;
    setSaving(true);
    setError(null);
    const existing = logs.find((log) => log.log_date === selectedDay);

    if (!dayDone && existing) {
      setLogs((items) => items.filter((log) => log.id !== existing.id));
      try {
        await executeOrQueue(
          { userId, table: "daily_habit_logs", operation: "delete", recordId: existing.id, payload: {}, dedupeKey: `habit-log:${habit.id}:${selectedDay}` },
          async () => { const { error: requestError } = await supabase.from("daily_habit_logs").delete().eq("id", existing.id); if (requestError) throw requestError; }, undefined,
        );
      } catch {
        setLogs((items) => [...items, existing]);
        setError("Не удалось изменить запись дня.");
        setSaving(false);
        return;
      }
    } else if (dayDone && existing) {
      const previous = existing;
      const updated = { ...existing, note: dayNote.trim() || null };
      setLogs((items) => items.map((log) => (log.id === existing.id ? updated : log)));
      try {
        await executeOrQueue(
          { userId, table: "daily_habit_logs", operation: "update", recordId: existing.id, payload: { note: updated.note }, dedupeKey: `habit-log:${habit.id}:${selectedDay}` },
          async () => { const { error: requestError } = await supabase.from("daily_habit_logs").update({ note: updated.note }).eq("id", existing.id); if (requestError) throw requestError; }, undefined,
        );
      } catch {
        setLogs((items) => items.map((log) => (log.id === existing.id ? previous : log)));
        setError("Не удалось сохранить заметку.");
        setSaving(false);
        return;
      }
    } else if (dayDone && !existing) {
      const optimistic: DailyHabitLog = {
        id: crypto.randomUUID(), habit_id: habit.id, user_id: userId, log_date: selectedDay,
        completed_at: new Date().toISOString(), note: dayNote.trim() || null,
      };
      setLogs((items) => [...items, optimistic]);
      try {
        const data = await executeOrQueue(
          { userId, table: "daily_habit_logs", operation: "insert", recordId: optimistic.id, payload: optimistic, dedupeKey: `habit-log:${habit.id}:${selectedDay}` },
          async () => { const { data: saved, error: requestError } = await supabase.from("daily_habit_logs").insert(optimistic).select().single(); if (requestError || !saved) throw requestError ?? new Error("Не удалось сохранить запись"); return saved; }, optimistic,
        );
        setLogs((items) => items.map((log) => (log.id === optimistic.id ? data : log)));
      } catch {
        setLogs((items) => items.filter((log) => log.id !== optimistic.id));
        setError("Не удалось сохранить запись дня.");
        setSaving(false);
        return;
      }
    }

    haptic("success");
    setSaving(false);
    setSelectedDay(null);
  }

  function beginEdit() {
    setDraftTitle(habit.title);
    setDraftIcon(habit.icon ?? "");
    setDraftDescription(habit.description ?? "");
    setDraftWeekdays(habit.weekdays);
    setDraftColor(habit.color);
    setMenuOpen(false);
    setEditOpen(true);
  }

  async function saveHabit(event: React.FormEvent) {
    event.preventDefault();
    if (!draftTitle.trim() || draftWeekdays.length === 0) return;
    setSaving(true);
    const update = {
      title: draftTitle.trim(), icon: draftIcon.trim() || null, description: draftDescription.trim() || null,
      weekdays: draftWeekdays, color: draftColor,
    };
    const previous = habit;
    setHabit({ ...habit, ...update });
    try {
      await executeOrQueue(
        { userId: habit.user_id, table: "daily_habits", operation: "update", recordId: habit.id, payload: update, dedupeKey: `habit:${habit.id}` },
        async () => { const { error: requestError } = await supabase.from("daily_habits").update(update).eq("id", habit.id); if (requestError) throw requestError; }, undefined,
      );
      setEditOpen(false);
      haptic("success");
    } catch {
      setHabit(previous);
      setError("Не удалось сохранить привычку.");
    }
    setSaving(false);
  }

  async function archiveHabit() {
    if (!window.confirm("Переместить привычку в архив? История выполнений сохранится.")) return;
    setMenuOpen(false);
    try {
      await executeOrQueue(
        { userId: habit.user_id, table: "daily_habits", operation: "update", recordId: habit.id, payload: { is_archived: true }, dedupeKey: `habit:${habit.id}` },
        async () => { const { error: requestError } = await supabase.from("daily_habits").update({ is_archived: true }).eq("id", habit.id); if (requestError) throw requestError; }, undefined,
      );
    } catch {
      setError("Не удалось архивировать привычку.");
      return;
    }
    router.push("/doit/dashboard");
    router.refresh();
  }

  return (
    <div className="home-content mx-auto w-full max-w-[120rem] px-5 pb-12 pt-5 sm:px-8 lg:px-10 2xl:px-12">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Link href="/doit/dashboard" className="h-chip flex h-10 items-center gap-1.5 px-3 text-sm font-medium" aria-label="Назад к привычкам">
          <ArrowLeft size={17} /> Привычки
        </Link>
        <div className="relative">
          <button type="button" onClick={() => setMenuOpen((value) => !value)} className="h-chip flex h-10 w-10 items-center justify-center" aria-label="Действия с привычкой" aria-expanded={menuOpen}>
            <MoreHorizontal size={19} />
          </button>
          {menuOpen && (
            <div className="h-glass absolute right-0 top-12 z-30 w-48 overflow-hidden p-1.5">
              <button type="button" onClick={beginEdit} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-[var(--h-chip)]"><Pencil size={15} /> Изменить</button>
              <button type="button" onClick={archiveHabit} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-[var(--h-danger)] hover:bg-[var(--h-chip)]"><Archive size={15} /> В архив</button>
            </div>
          )}
        </div>
      </div>

      {error && <p className="mb-4 rounded-2xl border border-red-300/50 bg-red-500/10 px-4 py-2.5 text-sm text-[var(--h-danger)]">{error}</p>}

      <header className="h-rise overflow-hidden rounded-[28px] p-5 text-white shadow-xl sm:p-6" style={{ background: gradient, "--habit-start": color.start } as React.CSSProperties}>
        <div className="flex items-center gap-4">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-white/35 bg-white/20 text-3xl shadow-inner">{habit.icon || "⭐️"}</span>
          <div className="min-w-0 flex-1">
            <h1 className="break-words text-[28px] font-semibold leading-tight tracking-tight">{habit.title}</h1>
            <p className="mt-1 text-sm text-white/75">{scheduleText(habit.weekdays)}</p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2 text-sm font-semibold">
          <Flame size={17} fill="currentColor" /> {stats.currentStreak} {stats.currentStreak === 1 ? "день" : "дней"} подряд
        </div>
      </header>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(20rem,0.8fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <section className="h-glass h-rise p-4 sm:p-5" style={{ animationDelay: "80ms", "--habit-start": color.start } as React.CSSProperties}>
            <h2 className="mb-3 flex items-center gap-2.5 text-[13px] font-medium"><span className="h-tile"><Activity size={17} /></span> Хитмап</h2>
            <div className="overflow-x-auto pb-1">
              <div className="grid min-w-[22rem] grid-flow-col grid-rows-7 gap-1" role="img" aria-label="Выполнение привычки за 20 недель">
                {heat.map((day) => {
                  const future = day > today;
                  const scheduled = isScheduledISO(day, habit.weekdays, habit.created_at);
                  const done = completedDates.has(day);
                  return <span key={day} title={`${day}: ${done ? "выполнено" : scheduled ? "не выполнено" : "не запланировано"}`} className="h-3.5 rounded-[4px]" style={{ background: future || !scheduled ? "color-mix(in srgb, var(--h-dim) 35%, transparent)" : done ? color.start : "var(--h-dim)" }} />;
                })}
              </div>
            </div>
            <div className="h-sub mt-3 flex items-center justify-end gap-1.5 text-[9px]"><span>меньше</span><span className="h-2.5 w-3.5 rounded bg-[var(--h-dim)]" /><span className="h-2.5 w-3.5 rounded" style={{ background: color.start, opacity: 0.45 }} /><span className="h-2.5 w-3.5 rounded" style={{ background: color.start }} /><span>больше</span></div>
          </section>

          <section className="h-glass h-rise p-4 sm:p-5" style={{ animationDelay: "140ms" }}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <button type="button" onClick={() => setVisibleMonth(shiftMonth(visibleMonth, -1))} className="h-chip h-9 w-9 justify-center" aria-label="Предыдущий месяц">←</button>
              <h2 className="text-sm font-medium capitalize">{monthTitle(visibleMonth)}</h2>
              <button type="button" onClick={() => setVisibleMonth(shiftMonth(visibleMonth, 1))} disabled={visibleMonth >= today.slice(0, 7)} className="h-chip h-9 w-9 justify-center disabled:opacity-30" aria-label="Следующий месяц">→</button>
            </div>
            <div className="mb-1 grid grid-cols-7 text-center text-[10px] font-medium text-[var(--h-sub)]">{["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((label) => <span key={label}>{label}</span>)}</div>
            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((day, index) => day ? (
                <button key={day} type="button" disabled={day > today} onClick={() => openDay(day)} aria-label={`${dateTitle(day)}: ${completedDates.has(day) ? "выполнено" : "не выполнено"}`} className="relative flex aspect-square items-center justify-center rounded-full text-xs font-medium transition-transform active:scale-90 disabled:opacity-25" style={{ background: completedDates.has(day) ? gradient : isScheduledISO(day, habit.weekdays, habit.created_at) ? "var(--h-dim)" : "color-mix(in srgb, var(--h-dim) 35%, transparent)", color: completedDates.has(day) ? "#fff" : undefined, boxShadow: day === today ? `0 0 0 2px var(--h-raise), 0 0 0 3.5px ${color.start}` : undefined }}>
                  {Number(day.slice(-2))}
                </button>
              ) : <span key={`blank-${index}`} />)}
            </div>
          </section>

          <section className="h-glass h-rise p-4 sm:p-5" style={{ animationDelay: "260ms" }}>
            <h2 className="mb-4 flex items-center gap-2.5 text-[13px] font-medium"><span className="h-tile"><BarChart3 size={17} /></span> Динамика за 30 дней</h2>
            <div className="grid h-36 grid-cols-[repeat(30,minmax(4px,1fr))] items-end gap-1" aria-label="График выполнения за 30 дней">
              {chartDays.map((day) => {
                const scheduled = isScheduledISO(day, habit.weekdays, habit.created_at);
                const done = completedDates.has(day);
                return <span key={day} title={`${day}: ${done ? "100%" : "0%"}`} className="min-h-1 rounded-t-[4px]" style={{ height: done ? "100%" : scheduled ? "12%" : "4%", background: done ? gradient : "var(--h-dim)", opacity: scheduled || done ? 1 : 0.35 }} />;
              })}
            </div>
            <div className="h-sub mt-2 flex justify-between text-[9px]"><span>{chartDays[0].slice(5).replace("-", ".")}</span><span>сегодня</span></div>
          </section>
        </div>

        <aside className="flex min-w-0 flex-col gap-4">
          <section className="h-rise" style={{ animationDelay: "180ms", "--habit-start": color.start } as React.CSSProperties}>
            <div className="mb-3 flex items-center justify-between gap-3 px-1">
              <h2 className="text-[13px] font-medium">Статистика</h2>
              <select value={period} onChange={(event) => setPeriod(event.target.value as RatePeriod)} className="h-chip rounded-full px-3 py-1.5 text-xs outline-none">
                {(Object.keys(PERIOD_LABELS) as RatePeriod[]).map((key) => <option key={key} value={key}>{PERIOD_LABELS[key]}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <StatTile icon={Flame} value={String(stats.currentStreak)} label="Текущий стрик" gradient={gradient} />
              <StatTile icon={Trophy} value={String(stats.bestStreak)} label="Лучший стрик" gradient={gradient} />
              <StatTile icon={Activity} value={`${Math.round(rate * 100)}%`} label={`Выполнено · ${PERIOD_LABELS[period].toLowerCase()}`} gradient={gradient} />
              <StatTile icon={CheckCircle2} value={String(stats.totalCompletions)} label="Всего выполнений" gradient={gradient} />
            </div>
          </section>

          {habit.description && (
            <section className="h-glass h-rise p-4 sm:p-5" style={{ animationDelay: "320ms" }}>
              <h2 className="mb-2 text-[13px] font-medium">Зачем эта привычка</h2>
              <p className="h-sub whitespace-pre-wrap text-sm leading-relaxed">{habit.description}</p>
            </section>
          )}

          <section className="h-glass h-rise p-4" style={{ animationDelay: "380ms" }}>
            <div className="flex items-center gap-2.5"><span className="h-tile"><CalendarDays size={17} /></span><div><p className="text-[13px] font-medium">Создана</p><p className="h-sub mt-0.5 text-[10px]">{dateTitle(habit.created_at.slice(0, 10))}</p></div></div>
          </section>
        </aside>
      </div>

      <Modal open={Boolean(selectedDay)} onClose={() => setSelectedDay(null)} title="Запись дня">
        {selectedDay && <p className="h-sub text-sm capitalize">{dateTitle(selectedDay)}</p>}
        <button type="button" onClick={() => setDayDone((value) => !value)} className="flex w-full items-center justify-between rounded-2xl border border-[var(--h-border)] bg-[var(--h-chip)] px-4 py-3 text-sm font-medium">
          Выполнено
          <span className="flex h-7 w-7 items-center justify-center rounded-full text-white" style={{ background: dayDone ? gradient : "var(--h-dim)" }}>{dayDone && <Check size={16} strokeWidth={3} />}</span>
        </button>
        <label className="block text-sm"><span className="h-sub mb-1.5 block text-xs">Заметка</span><textarea value={dayNote} onChange={(event) => setDayNote(event.target.value)} rows={3} placeholder="Как прошло?" className={INPUT_CLASS} /></label>
        {error && <p className="text-sm text-[var(--h-danger)]">{error}</p>}
        <div className="flex justify-end gap-2"><button type="button" onClick={() => setSelectedDay(null)} className={`${BUTTON.ghost} ${BUTTON_SIZE.sm}`}>Отмена</button><button type="button" disabled={saving || !userId} onClick={saveDay} className={`${BUTTON.primary} ${BUTTON_SIZE.sm}`}>Сохранить</button></div>
      </Modal>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Изменить привычку">
        <form onSubmit={saveHabit} className="space-y-4">
          <div className="flex gap-2"><input value={draftIcon} onChange={(event) => setDraftIcon(event.target.value.slice(0, 2))} placeholder="🙂" aria-label="Эмодзи" className={`${INPUT_CLASS} w-16 text-center text-lg`} /><input value={draftTitle} onChange={(event) => setDraftTitle(event.target.value)} placeholder="Название привычки" required className={INPUT_CLASS} /></div>
          <textarea value={draftDescription} onChange={(event) => setDraftDescription(event.target.value)} rows={3} placeholder="Зачем вам эта привычка?" className={INPUT_CLASS} />
          <div><p className="h-sub mb-2 text-xs">Дни недели</p><div className="grid grid-cols-7 gap-1.5">{MONDAY_FIRST.map((day) => { const active = draftWeekdays.includes(day); return <button key={day} type="button" onClick={() => setDraftWeekdays((items) => active ? items.filter((item) => item !== day) : [...items, day])} className="rounded-full py-2 text-xs font-medium" style={{ background: active ? gradient : "var(--h-chip)", color: active ? "#fff" : "var(--h-sub)" }}>{WEEKDAY_LABELS[day]}</button>; })}</div></div>
          <div><p className="h-sub mb-2 text-xs">Цвет</p><div className="grid grid-cols-6 gap-2">{HABIT_PALETTE.map((item) => <button key={item.id} type="button" onClick={() => setDraftColor(item.start)} aria-label={item.name} className="flex h-9 items-center justify-center rounded-full text-white" style={{ background: `linear-gradient(135deg, ${item.start}, ${item.end})`, outline: draftColor === item.start ? "2px solid var(--h-text)" : "none", outlineOffset: 2 }}>{draftColor === item.start && <Check size={15} />}</button>)}</div></div>
          {draftWeekdays.length === 0 && <p className="text-xs text-[var(--h-danger)]">Выберите хотя бы один день.</p>}
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setEditOpen(false)} className={`${BUTTON.ghost} ${BUTTON_SIZE.sm}`}>Отмена</button><button type="submit" disabled={saving || draftWeekdays.length === 0} className={`${BUTTON.primary} ${BUTTON_SIZE.sm}`}>Сохранить</button></div>
        </form>
      </Modal>
    </div>
  );
}
