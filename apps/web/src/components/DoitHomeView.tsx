"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, BarChart3, Check, Flame, GripVertical, ListChecks, ListOrdered, Plus, Trophy, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { WEEKDAY_LABELS, daysAgoISO } from "@/lib/doit-dates";
import { DEFAULT_DAILY_HABITS } from "@/lib/doit-default-habits";
import {
  ACHIEVEMENTS,
  HABIT_PALETTE,
  type AchievementKind,
  addDaysISO,
  currentStreak,
  earnedAchievements,
  habitColorFor,
  levelInfo,
  progressHeadline,
  weekDays,
  xpFromCompletions,
} from "@/lib/habitly";
import type { DailyHabit, DailyHabitLog } from "@/lib/doit/database.types";
import { createPortal } from "react-dom";
import Modal, { overlayRoot } from "@/components/ui/Modal";
import { BUTTON, BUTTON_SIZE } from "@/components/ui/styles";
import { Bars, TickGauge } from "@/components/home/HomeWidgets";
import WeekStrip from "@/components/doit/WeekStrip";
import HabitCard from "@/components/doit/HabitCard";
import HabitHeatmapCard from "@/components/doit/HabitHeatmapCard";
import { Confetti } from "@/components/doit/Particles";
import { playComplete, playPerfect, playUndo } from "@/lib/sound";
import { haptic } from "@/lib/native";
import { executeOrQueue } from "@/lib/offline/operations";
import { listMutations, readSnapshot, writeSnapshot } from "@/lib/offline/idb";
import { reconcilePendingRows } from "@/lib/offline/reconcile";
import { moveHabit, normalizeHabitOrder, sortHabits } from "@/lib/habit-order";

function weekdayOf(iso: string): number {
  return new Date(`${iso}T00:00:00Z`).getUTCDay();
}

function scheduleText(weekdays: number[]): string {
  if (weekdays.length === 7) return "Каждый день";
  return [1, 2, 3, 4, 5, 6, 0]
    .filter((d) => weekdays.includes(d))
    .map((d) => WEEKDAY_LABELS[d])
    .join(", ");
}

export default function DoitHomeView({
  initialHabits,
  initialLogs,
  today,
  userId,
  renderedAt,
}: {
  initialHabits: DailyHabit[];
  initialLogs: DailyHabitLog[];
  today: string;
  /** Идентификатор пользователя с сервера: отметка срабатывает мгновенно, без запроса к Supabase Auth. */
  userId: string | null;
  /** Когда сервер собрал страницу. Если с тех пор прошло много времени (страница открылась из кэша переходов), данные тихо обновляются. */
  renderedAt: number;
}) {
  const supabase = createClient();
  const [habits, setHabits] = useState(() => sortHabits(initialHabits));
  const [logs, setLogs] = useState(initialLogs);
  const [selected, setSelected] = useState(today);
  const [showForm, setShowForm] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [title, setTitle] = useState("");
  const [icon, setIcon] = useState("");
  const [colorId, setColorId] = useState(HABIT_PALETTE[0].id);
  const [submitting, setSubmitting] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [unlocked, setUnlocked] = useState<AchievementKind[]>([]);
  const [showOrder, setShowOrder] = useState(false);
  const [orderDraft, setOrderDraft] = useState<DailyHabit[]>([]);
  const [orderSaving, setOrderSaving] = useState(false);
  const [orderError, setOrderError] = useState("");
  const seeded = useRef(false);
  const userActed = useRef(false);
  const [offlineHydrated, setOfflineHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!userId) return;
    void Promise.all([
      readSnapshot<DailyHabit[]>("habits:list", userId),
      readSnapshot<DailyHabitLog[]>("habits:logs", userId),
    ]).then(([cachedHabits, cachedLogs]) => {
      if (cancelled || userActed.current) return;
      if (cachedHabits) setHabits(sortHabits(cachedHabits));
      if (cachedLogs) setLogs(cachedLogs);
      setOfflineHydrated(true);
    }).catch(() => {
      setOfflineHydrated(true);
    });
    return () => { cancelled = true; };
  }, [userId]);

  useEffect(() => {
    if (!userId || !offlineHydrated) return;
    void writeSnapshot("habits:list", habits, userId);
  }, [habits, offlineHydrated, userId]);

  useEffect(() => {
    if (!userId || !offlineHydrated) return;
    void writeSnapshot("habits:logs", logs, userId);
  }, [logs, offlineHydrated, userId]);

  // Первый заход без привычек — подтягиваем стартовый набор из Notion-проекта "ПРОСТО СДЕЛАЙ".
  useEffect(() => {
    if (seeded.current || initialHabits.length > 0) return;
    seeded.current = true;

    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from("daily_habits")
        .insert(
          DEFAULT_DAILY_HABITS.map((h) => ({
            title: h.title,
            icon: h.icon,
            color: h.color,
            user_id: user.id,
          }))
        )
        .select();

      if (data) setHabits(sortHabits(data));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Переход из кэша мгновенный, но данные в нём могли устареть: подтягиваем свежие в фоне
  useEffect(() => {
    if (Date.now() - renderedAt < 20_000) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .rpc("doit_home_page_data", { p_today: today, p_history_from: daysAgoISO(365) })
        .single<{ habits: DailyHabit[]; logs: DailyHabitLog[] }>();
      if (cancelled || !data) return;
      const queue = await listMutations(userId);
      setHabits(sortHabits(reconcilePendingRows(data.habits, queue, "daily_habits") as DailyHabit[]));
      setLogs(reconcilePendingRows(data.logs, queue, "daily_habit_logs") as DailyHabitLog[]);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const doneOnSelected = useMemo(
    () => new Set(logs.filter((l) => l.log_date === selected).map((l) => l.habit_id)),
    [logs, selected],
  );
  const scheduled = habits.filter((h) => h.weekdays.includes(weekdayOf(selected)));
  const doneCount = scheduled.filter((h) => doneOnSelected.has(h.id)).length;
  const fraction = scheduled.length === 0 ? 0 : doneCount / scheduled.length;

  const logsByHabit = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const log of logs) {
      if (!map.has(log.habit_id)) map.set(log.habit_id, new Set());
      map.get(log.habit_id)!.add(log.log_date);
    }
    return map;
  }, [logs]);

  const level = levelInfo(xpFromCompletions(logs.length));
  const earned = useMemo(() => earnedAchievements(habits, logs, today), [habits, logs, today]);
  const seenAchievements = useRef<Set<AchievementKind> | null>(null);

  // Новое достижение показываем только после действия пользователя, уже заработанные не всплывают при загрузке
  useEffect(() => {
    if (seenAchievements.current === null) {
      seenAchievements.current = new Set(earned);
      return;
    }
    const fresh = [...earned].filter((kind) => !seenAchievements.current!.has(kind));
    seenAchievements.current = new Set(earned);
    if (fresh.length > 0 && userActed.current) setUnlocked((queue) => [...queue, ...fresh]);
  }, [earned]);

  useEffect(() => {
    if (!celebrate) return;
    const timer = setTimeout(() => setCelebrate(false), 3600);
    return () => clearTimeout(timer);
  }, [celebrate]);

  async function toggleHabit(habit: DailyHabit) {
    userActed.current = true;
    const isDone = doneOnSelected.has(habit.id);

    if (isDone) {
      const log = logs.find((l) => l.habit_id === habit.id && l.log_date === selected);
      if (!log) return;
      playUndo();
      haptic("light");
      setLogs((prev) => prev.filter((l) => l.id !== log.id));
      try {
        await executeOrQueue(
          { userId: log.user_id, table: "daily_habit_logs", operation: "delete", recordId: log.id, payload: {}, dedupeKey: `habit-log:${habit.id}:${selected}` },
          async () => { const { error } = await supabase.from("daily_habit_logs").delete().eq("id", log.id); if (error) throw error; }, undefined,
        );
      } catch {
        setLogs((prev) => (prev.some((l) => l.id === log.id) ? prev : [...prev, log]));
      }
      return;
    }

    if (!userId) return;
    // Отметка появляется сразу, запись в базу идёт следом в фоне
    const optimistic: DailyHabitLog = {
      id: crypto.randomUUID(),
      habit_id: habit.id,
      user_id: userId,
      log_date: selected,
      completed_at: new Date().toISOString(),
      note: null,
    };
    setLogs((prev) => [...prev, optimistic]);
    if (scheduled.length > 0 && doneCount + 1 === scheduled.length) {
      setCelebrate(true);
      playPerfect();
      haptic("success");
    } else {
      playComplete();
      haptic("medium");
    }

    try {
      const data = await executeOrQueue(
        { userId, table: "daily_habit_logs", operation: "insert", recordId: optimistic.id, payload: optimistic, dedupeKey: `habit-log:${habit.id}:${selected}` },
        async () => {
          const { data: saved, error } = await supabase.from("daily_habit_logs").insert(optimistic).select().single();
          if (error || !saved) throw error ?? new Error("Не удалось сохранить отметку");
          return saved;
        }, optimistic,
      );
      setLogs((prev) => prev.map((l) => (l.id === optimistic.id ? data : l)));
    } catch {
      setLogs((prev) => prev.filter((l) => l.id !== optimistic.id)); // не удалось: убираем отметку
    }
  }

  async function addHabit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);

    if (!userId) {
      setSubmitting(false);
      return;
    }

    const color = HABIT_PALETTE.find((c) => c.id === colorId) ?? HABIT_PALETTE[0];
    const now = new Date().toISOString();
    const optimistic: DailyHabit = {
      id: crypto.randomUUID(), user_id: userId, title: title.trim(), description: null, icon: icon.trim() || null,
      color: color.start, weekdays: [0, 1, 2, 3, 4, 5, 6], reminder_time: null,
      sort_order: habits.length === 0 ? 0 : Math.max(...habits.map((habit) => habit.sort_order)) + 10,
      is_archived: false, created_at: now, updated_at: now,
    };
    try {
      const data = await executeOrQueue(
        { userId, table: "daily_habits", operation: "insert", recordId: optimistic.id, payload: optimistic, dedupeKey: `habit:${optimistic.id}` },
        async () => { const { data: saved, error } = await supabase.from("daily_habits").insert(optimistic).select().single(); if (error || !saved) throw error ?? new Error("Не удалось создать привычку"); return saved; },
        optimistic,
      );
      setHabits([...habits, data]);
      setTitle("");
      setIcon("");
      setColorId(HABIT_PALETTE[0].id);
      setShowForm(false);
    } finally {
      setSubmitting(false);
    }
  }

  async function removeHabit(id: string) {
    setHabits(habits.filter((h) => h.id !== id));
    if (!userId) return;
    await executeOrQueue(
      { userId, table: "daily_habits", operation: "update", recordId: id, payload: { is_archived: true }, dedupeKey: `habit:${id}` },
      async () => { const { error } = await supabase.from("daily_habits").update({ is_archived: true }).eq("id", id); if (error) throw error; }, undefined,
    );
  }

  function openHabitOrder() {
    setOrderDraft(sortHabits(habits));
    setOrderError("");
    setShowOrder(true);
  }

  function shiftHabit(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= orderDraft.length) return;
    haptic("light");
    setOrderDraft((current) => moveHabit(current, index, target));
  }

  async function saveHabitOrder() {
    if (!userId) return;
    const previous = habits;
    const ordered = normalizeHabitOrder(orderDraft);
    const changed = ordered.filter((habit) => previous.find((row) => row.id === habit.id)?.sort_order !== habit.sort_order);
    setOrderSaving(true);
    setOrderError("");
    setHabits(ordered);
    try {
      for (const habit of changed) {
        await executeOrQueue(
          { userId, table: "daily_habits", operation: "update", recordId: habit.id, payload: { sort_order: habit.sort_order }, dedupeKey: `habit:${habit.id}` },
          async () => {
            const { error } = await supabase.from("daily_habits").update({ sort_order: habit.sort_order }).eq("id", habit.id);
            if (error) throw error;
          },
          undefined,
        );
      }
      haptic("success");
      setShowOrder(false);
    } catch {
      setHabits(previous);
      setOrderError("Не удалось сохранить порядок. Попробуйте ещё раз.");
    } finally {
      setOrderSaving(false);
    }
  }

  const days = weekDays(today);
  const currentUnlock = unlocked[0] ? ACHIEVEMENTS.find((a) => a.kind === unlocked[0]) : null;
  const ACCENT_GRADIENT = "linear-gradient(135deg, var(--h-accent-2), var(--h-accent))";

  // Доля выполненного по дню: сколько привычек из запланированных отмечено
  function dayRatio(iso: string): number {
    const weekday = weekdayOf(iso);
    const planned = habits.filter((h) => h.weekdays.includes(weekday)).length;
    if (planned === 0) return 0;
    return habits.filter((h) => logsByHabit.get(h.id)?.has(iso)).length / planned;
  }
  const last7 = Array.from({ length: 7 }, (_, i) => addDaysISO(today, i - 6));
  const week7 = last7.map((iso) => habits.filter((h) => logsByHabit.get(h.id)?.has(iso)).length);
  const weekEnd = days[days.length - 1];
  const heat = Array.from({ length: 84 }, (_, i) => addDaysISO(weekEnd, i - 83));

  return (
    <div className="hb-page home-content text-[var(--h-text)]">
      <div className="mx-auto w-full max-w-[120rem] px-5 pb-10 pt-6 sm:px-8 lg:px-10 2xl:px-12">
        {celebrate && <Confetti seed={logs.length} />}

        <header className="h-rise mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="min-w-0">
            <h1 className="break-words text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">Привычки</h1>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAchievements(true)}
              className="h-chip py-1.5 pl-1.5 pr-4 text-xs transition-transform active:scale-95"
              title="Уровень и достижения"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium text-white" style={{ background: ACCENT_GRADIENT }}>
                {level.level}
              </span>
              {level.title} · {level.currentXP} XP
            </button>
            <Link href="/doit/stats" className="h-chip px-4 py-2 text-sm font-medium transition-transform active:scale-95" title="Расширенная статистика">
              <BarChart3 size={16} />
              <span className="hidden sm:inline">Статистика</span>
            </Link>
            <button
              type="button"
              onClick={openHabitOrder}
              className="h-chip px-4 py-2 text-sm font-medium transition-transform active:scale-95"
              title="Изменить порядок привычек"
            >
              <ListOrdered size={16} />
              <span className="hidden sm:inline">Порядок</span>
            </button>
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="h-chip px-4 py-2 text-sm font-medium transition-transform active:scale-95"
              style={{ background: ACCENT_GRADIENT, color: "#fff", borderColor: "transparent" }}
            >
              <Plus size={16} />
              <span className="hidden sm:inline">Добавить привычку</span>
            </button>
          </div>
        </header>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_24rem] xl:items-start">
          <div className="flex min-w-0 flex-col gap-4">
            <div className="h-glass h-rise px-3 py-2" style={{ animationDelay: "120ms" }}>
              <WeekStrip days={days} today={today} selected={selected} onSelect={setSelected} />
            </div>

            <section className="flex flex-col gap-3">
              <div className="h-rise flex items-center gap-2 px-1 text-sm font-medium" style={{ animationDelay: "220ms" }}>
                <span>Привычки</span>
                <span className="flex-1" />
                <span className="h-sub">{scheduled.length}</span>
              </div>
              {scheduled.length === 0 && (
                <p className="h-sub py-10 text-center text-sm">Пока нет привычек на этот день. Добавьте первую.</p>
              )}
              <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(19rem,1fr))]">
                {scheduled.map((habit, index) => {
                  const done = doneOnSelected.has(habit.id);
                  return (
                    <div key={habit.id} className="h-rise" style={{ animationDelay: `${300 + Math.min(index, 8) * 90}ms` }}>
                    <HabitCard
                      icon={habit.icon}
                      title={habit.title}
                      subtitle={done ? "Выполнено" : scheduleText(habit.weekdays)}
                      color={habitColorFor(habit.color)}
                      streak={currentStreak(logsByHabit.get(habit.id) ?? new Set(), today)}
                      done={done}
                      href={`/doit/habits/${habit.id}`}
                      onToggle={() => toggleHabit(habit)}
                      onDelete={() => removeHabit(habit.id)}
                    />
                    </div>
                  );
                })}
              </div>
            </section>

            {showForm ? (
              <form onSubmit={addHabit} className="h-glass flex flex-col gap-3 p-4">
                <div className="flex gap-2">
                  <input
                    autoFocus
                    value={icon}
                    onChange={(e) => setIcon(e.target.value.slice(0, 2))}
                    placeholder="🙂"
                    aria-label="Эмодзи"
                    className="w-14 rounded-xl border border-[var(--h-border)] bg-[var(--h-chip)] px-2 py-2 text-center text-lg outline-none focus:border-[var(--h-accent)]"
                  />
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Название привычки"
                    aria-label="Название привычки"
                    className="min-w-0 flex-1 rounded-xl border border-[var(--h-border)] bg-[var(--h-chip)] px-3 py-2 text-sm outline-none placeholder:text-[var(--h-sub)] focus:border-[var(--h-accent)]"
                  />
                </div>
                <div className="grid grid-cols-6 gap-2 sm:grid-cols-12" role="radiogroup" aria-label="Цвет привычки">
                  {HABIT_PALETTE.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      role="radio"
                      aria-checked={colorId === c.id}
                      aria-label={c.name}
                      title={c.name}
                      onClick={() => setColorId(c.id)}
                      className="flex h-9 items-center justify-center rounded-full text-white transition-transform"
                      style={{
                        background: `linear-gradient(135deg, ${c.start}, ${c.end})`,
                        outline: colorId === c.id ? "2px solid var(--h-text)" : "none",
                        outlineOffset: 2,
                        transform: colorId === c.id ? "scale(1.08)" : "scale(1)",
                      }}
                    >
                      {colorId === c.id && <Check size={16} strokeWidth={3} />}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                    style={{ background: ACCENT_GRADIENT }}
                  >
                    <Plus size={14} /> Добавить
                  </button>
                  <button type="button" onClick={() => setShowForm(false)} className="h-sub flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm">
                    <X size={14} /> Отмена
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="h-sub flex items-center justify-center gap-1.5 rounded-[24px] border border-dashed border-[var(--h-line)] py-3.5 text-sm transition-colors hover:text-[var(--h-text)]"
              >
                <Plus size={15} /> Добавить привычку
              </button>
            )}

            <HabitHeatmapCard heat={heat} today={today} dayRatio={dayRatio} />
          </div>

          <aside className="flex flex-col gap-4">
            <section className="h-glass h-rise flex flex-col items-center p-4" style={{ animationDelay: "200ms" }}>
              <div className="mb-2 flex w-full items-center gap-2.5 text-[13px]">
                <span className="h-tile"><ListChecks size={17} strokeWidth={1.8} /></span>
                <span className="font-medium">Сегодня</span>
              </div>
              <TickGauge fraction={fraction} value={`${doneCount} из ${scheduled.length}`} caption={scheduled.length === 0 ? "ничего не запланировано" : progressHeadline(fraction)} />
            </section>

            <button
              type="button"
              onClick={() => setShowAchievements(true)}
              className="h-glass h-rise p-4 text-left transition-transform duration-200 hover:-translate-y-0.5"
              style={{ animationDelay: "380ms" }}
              aria-label="Уровень и достижения"
            >
              <div className="mb-3 flex items-center gap-2.5 text-[13px]">
                <span className="h-tile"><Trophy size={17} strokeWidth={1.8} /></span>
                <span className="font-medium">Уровень {level.level} · {level.title}</span>
                <span className="h-sub ml-auto text-[10px]">{earned.size}/{ACHIEVEMENTS.length}</span>
              </div>
              <p className="text-[26px] font-light leading-none">
                {level.currentXP} <span className="h-sub text-xs">{level.ceilingXP === null ? "XP" : `из ${level.ceilingXP} XP`}</span>
              </p>
              <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-[var(--h-dim)]">
                <span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.round(level.progress * 100)}%`, background: ACCENT_GRADIENT }} />
              </span>
            </button>

            <section className="h-glass h-rise p-4" style={{ animationDelay: "560ms" }}>
              <div className="mb-1 flex items-center gap-2.5 text-[13px]">
                <span className="h-tile"><BarChart3 size={17} strokeWidth={1.8} /></span>
                <span className="font-medium">Неделя</span>
                <span className="h-sub ml-auto text-[10px]">выполнено за день</span>
              </div>
              <Bars values={week7} labels={last7.map((iso) => WEEKDAY_LABELS[weekdayOf(iso)].slice(0, 1))} />
            </section>

            <section className="h-glass h-rise p-4" style={{ animationDelay: "740ms" }}>
              <div className="mb-2 flex items-center gap-2.5 text-[13px]">
                <span className="h-tile"><Flame size={17} strokeWidth={1.8} /></span>
                <span className="font-medium">Серии</span>
              </div>
              {habits.length === 0 ? (
                <p className="h-sub text-sm">нет привычек</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {habits.map((habit) => {
                    const color = habitColorFor(habit.color);
                    const streak = currentStreak(logsByHabit.get(habit.id) ?? new Set(), today);
                    return (
                      <li key={habit.id} className="flex items-center gap-2.5 text-sm">
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color.start }} />
                        <span className="flex-1 truncate">{habit.title}</span>
                        <span className="font-medium" style={{ color: streak > 0 ? "var(--h-accent)" : "var(--h-sub)" }}>{streak}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </aside>
        </div>
      </div>

      <Modal open={showAchievements} onClose={() => setShowAchievements(false)} title="Достижения">
        <ul className="flex flex-col gap-2">
          {ACHIEVEMENTS.map((a) => {
            const has = earned.has(a.kind);
            return (
              <li
                key={a.kind}
                className="flex items-center gap-3 rounded-2xl border border-[var(--h-border)] bg-[var(--h-chip)] p-3"
                style={{ opacity: has ? 1 : 0.55 }}
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl" style={{ background: has ? ACCENT_GRADIENT : "var(--h-dim)" }}>
                  {has ? a.icon : "🔒"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium">{a.title}</span>
                  <span className="h-sub block text-xs">{a.subtitle}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </Modal>

      <Modal open={showOrder} onClose={() => !orderSaving && setShowOrder(false)} title="Порядок привычек">
        <p className="h-sub text-sm">Расположите привычки так, как они должны отображаться каждый день.</p>
        <ol className="flex flex-col gap-2">
          {orderDraft.map((habit, index) => {
            const color = habitColorFor(habit.color);
            return (
              <li key={habit.id} className="flex items-center gap-2 rounded-2xl border border-[var(--h-border)] bg-[var(--h-chip)] p-2.5">
                <GripVertical size={17} className="h-sub shrink-0" aria-hidden="true" />
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base" style={{ background: `linear-gradient(135deg, ${color.start}, ${color.end})` }}>
                  {habit.icon || "⭐️"}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{habit.title}</span>
                <button type="button" onClick={() => shiftHabit(index, -1)} disabled={index === 0 || orderSaving} className="h-chip flex h-9 w-9 items-center justify-center p-0 disabled:opacity-30" aria-label={`Поднять «${habit.title}»`}>
                  <ArrowUp size={15} />
                </button>
                <button type="button" onClick={() => shiftHabit(index, 1)} disabled={index === orderDraft.length - 1 || orderSaving} className="h-chip flex h-9 w-9 items-center justify-center p-0 disabled:opacity-30" aria-label={`Опустить «${habit.title}»`}>
                  <ArrowDown size={15} />
                </button>
              </li>
            );
          })}
        </ol>
        {orderDraft.length === 0 && <p className="h-sub py-5 text-center text-sm">Сначала добавьте хотя бы одну привычку.</p>}
        {orderError && <p className="text-sm text-[var(--h-danger)]" role="alert">{orderError}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={() => setShowOrder(false)} disabled={orderSaving} className="h-chip px-4 py-2 text-sm">Отмена</button>
          <button type="button" onClick={saveHabitOrder} disabled={orderSaving || orderDraft.length === 0} className={`${BUTTON.primary} ${BUTTON_SIZE.md} disabled:opacity-50`}>
            {orderSaving ? "Сохраняю…" : "Сохранить порядок"}
          </button>
        </div>
      </Modal>

      {currentUnlock && (() => {
        const dialog = (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Новое достижение">
            <div className="h-modal w-full max-w-sm rounded-3xl p-6 text-center">
              <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full text-5xl" style={{ background: ACCENT_GRADIENT }}>
                {currentUnlock.icon}
              </div>
              <p className="h-sub mt-4 text-xs font-medium uppercase tracking-widest">Новое достижение</p>
              <h2 className="mt-1 text-2xl font-medium">{currentUnlock.title}</h2>
              <p className="h-sub mt-1 text-sm">{currentUnlock.subtitle}</p>
              <button type="button" onClick={() => setUnlocked((queue) => queue.slice(1))} className={`${BUTTON.primary} ${BUTTON_SIZE.md} mt-6 w-full`}>
                Продолжить
              </button>
            </div>
          </div>
        );
        const root = overlayRoot();
        return root ? createPortal(dialog, root) : dialog;
      })()}
    </div>
  );
}
