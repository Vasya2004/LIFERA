"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BarChart3, Check, MoreHorizontal, Plus, Trophy, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { WEEKDAY_LABELS } from "@/lib/doit-dates";
import { DEFAULT_DAILY_HABITS } from "@/lib/doit-default-habits";
import {
  ACHIEVEMENTS,
  BRAND,
  HABIT_PALETTE,
  type AchievementKind,
  addDaysISO,
  currentStreak,
  dateText,
  earnedAchievements,
  greeting,
  habitColorFor,
  levelInfo,
  progressHeadline,
  weekDays,
  xpFromCompletions,
} from "@/lib/habitly";
import type { DailyHabit, DailyHabitLog } from "@/lib/doit/database.types";
import PageHeader from "@/components/ui/PageHeader";
import { BUTTON, BUTTON_SIZE } from "@/components/ui/styles";
import ProgressRing from "@/components/doit/ProgressRing";
import WeekStrip from "@/components/doit/WeekStrip";
import HabitCard from "@/components/doit/HabitCard";
import { Confetti } from "@/components/doit/Particles";

const BRAND_GRADIENT = `linear-gradient(135deg, ${BRAND.start}, ${BRAND.end})`;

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
  userName,
}: {
  initialHabits: DailyHabit[];
  initialLogs: DailyHabitLog[];
  today: string;
  userName?: string | null;
}) {
  const supabase = createClient();
  const [habits, setHabits] = useState(initialHabits);
  const [logs, setLogs] = useState(initialLogs);
  const [selected, setSelected] = useState(today);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [title, setTitle] = useState("");
  const [icon, setIcon] = useState("");
  const [colorId, setColorId] = useState(HABIT_PALETTE[0].id);
  const [submitting, setSubmitting] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [unlocked, setUnlocked] = useState<AchievementKind[]>([]);
  const seeded = useRef(false);
  const userActed = useRef(false);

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

      if (data) setHabits(data);
    })();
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
      setLogs(logs.filter((l) => l.id !== log.id));
      await supabase.from("daily_habit_logs").delete().eq("id", log.id);
    } else {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const optimistic: DailyHabitLog = {
        id: crypto.randomUUID(),
        habit_id: habit.id,
        user_id: user.id,
        log_date: selected,
        completed_at: new Date().toISOString(),
        note: null,
      };
      setLogs([...logs, optimistic]);
      if (scheduled.length > 0 && doneCount + 1 === scheduled.length) setCelebrate(true);

      const { data } = await supabase
        .from("daily_habit_logs")
        .insert({ habit_id: habit.id, user_id: user.id, log_date: selected })
        .select()
        .single();

      if (data) {
        setLogs((prev) => prev.map((l) => (l.id === optimistic.id ? data : l)));
      }
    }
  }

  async function addHabit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setSubmitting(false);
      return;
    }

    const color = HABIT_PALETTE.find((c) => c.id === colorId) ?? HABIT_PALETTE[0];
    const { data, error } = await supabase
      .from("daily_habits")
      .insert({
        title: title.trim(),
        icon: icon.trim() || null,
        color: color.start,
        user_id: user.id,
      })
      .select()
      .single();

    setSubmitting(false);

    if (!error && data) {
      setHabits([...habits, data]);
      setTitle("");
      setIcon("");
      setColorId(HABIT_PALETTE[0].id);
      setShowForm(false);
    }
  }

  async function removeHabit(id: string) {
    setHabits(habits.filter((h) => h.id !== id));
    await supabase.from("daily_habits").update({ is_archived: true }).eq("id", id);
  }

  const days = weekDays(today);
  const currentUnlock = unlocked[0] ? ACHIEVEMENTS.find((a) => a.kind === unlocked[0]) : null;

  return (
    <div className="hb-root hb-page">
      <div>
        {celebrate && <Confetti seed={logs.length} />}

        <PageHeader
          title={<span suppressHydrationWarning>{greeting(new Date().getHours(), userName)}</span>}
          subtitle={dateText(selected)}
        >
          <button type="button" onClick={() => setShowForm(true)} className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}>
            <Plus size={16} />
            <span className="hidden sm:inline">Добавить привычку</span>
          </button>
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Действия"
              aria-expanded={menuOpen}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--hb-line)] bg-[var(--hb-soft)] transition-transform active:scale-95"
            >
              <MoreHorizontal size={18} strokeWidth={3} />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-12 z-20 w-56 overflow-hidden rounded-2xl border border-neutral-200 bg-white py-1 shadow-xl">
                <button
                  type="button"
                  className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm hover:bg-neutral-100"
                  onClick={() => {
                    setShowStats((v) => !v);
                    setMenuOpen(false);
                  }}
                >
                  <BarChart3 size={15} /> Статистика
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm hover:bg-neutral-100"
                  onClick={() => {
                    setShowAchievements(true);
                    setMenuOpen(false);
                  }}
                >
                  <Trophy size={15} /> Достижения
                </button>
              </div>
            )}
          </div>
        </PageHeader>

        <div className="grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start">
          <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
        <WeekStrip days={days} today={today} selected={selected} onSelect={setSelected} />

        <section className="hb-card flex items-center gap-4 p-4">
          <div className="relative h-[108px] w-[108px] shrink-0">
            <ProgressRing progress={fraction} size={108} lineWidth={12} />
            <div className="absolute inset-0 flex flex-col items-center justify-center px-[22px]">
              <span className="text-[44px] font-extrabold leading-none">{doneCount}</span>
              <span className="text-xs font-medium" style={{ color: "var(--hb-secondary)" }}>
                из {scheduled.length}
              </span>
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[17px] font-semibold">
              {scheduled.length === 0 ? "На сегодня ничего не запланировано" : progressHeadline(fraction)}
            </p>
            <p className="mt-1 text-xs font-medium" style={{ color: "var(--hb-secondary)" }}>
              Привычек выполнено сегодня
            </p>
          </div>
        </section>

        <button
          type="button"
          onClick={() => setShowAchievements(true)}
          className="hb-card flex items-center gap-3 px-4 py-3 text-left transition-transform active:scale-[0.98]"
          aria-label="Уровень и достижения"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base font-extrabold" style={{ background: BRAND_GRADIENT }}>
            {level.level}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-2">
              <span className="truncate text-[15px] font-semibold">{level.title}</span>
              <span className="shrink-0 text-xs font-medium" style={{ color: "var(--hb-secondary)" }}>
                {level.ceilingXP === null ? `${level.currentXP} XP` : `${level.currentXP} из ${level.ceilingXP} XP`}
              </span>
            </span>
            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--hb-soft)]">
              <span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.round(level.progress * 100)}%`, background: BRAND_GRADIENT }} />
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-xs font-medium" style={{ color: "var(--hb-secondary)" }}>
            <Trophy size={14} /> {earned.size}/{ACHIEVEMENTS.length}
          </span>
        </button>

        {showStats && (
          <section className="hb-card p-4">
            <p className="text-xs font-medium uppercase tracking-wide" style={{ color: "var(--hb-secondary)" }}>
              Серии
            </p>
            {habits.length === 0 ? (
              <p className="py-2 text-sm" style={{ color: "var(--hb-secondary)" }}>Нет привычек</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-1.5">
                {habits.map((habit) => {
                  const color = habitColorFor(habit.color);
                  const streak = currentStreak(logsByHabit.get(habit.id) ?? new Set(), today);
                  return (
                    <li key={habit.id} className="flex items-center gap-2.5 text-sm">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color.start }} />
                      <span className="flex-1 truncate">{habit.title}</span>
                      <span className="font-semibold" style={{ color: streak > 0 ? color.start : "var(--hb-secondary)" }}>{streak}</span>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mb-2 mt-4 text-xs font-medium uppercase tracking-wide" style={{ color: "var(--hb-secondary)" }}>
              Последние 7 дней
            </p>
            <div className="flex gap-1.5">
              {Array.from({ length: 7 }, (_, i) => addDaysISO(today, i - 6)).map((iso) => {
                const weekday = weekdayOf(iso);
                const planned = habits.filter((h) => h.weekdays.includes(weekday)).length;
                const done = habits.filter((h) => logsByHabit.get(h.id)?.has(iso)).length;
                const ratio = planned === 0 ? 0 : done / planned;
                return (
                  <div key={iso} className="flex flex-1 flex-col items-center gap-1.5">
                    <div
                      className="h-9 w-full rounded-lg"
                      title={`${done}/${planned}`}
                      style={{ background: ratio === 0 ? "var(--hb-soft)" : `color-mix(in srgb, ${BRAND.start} ${Math.round(ratio * 100)}%, var(--hb-soft))` }}
                    />
                    <span className="text-[10px]" style={{ color: "var(--hb-secondary)" }}>{WEEKDAY_LABELS[weekday]}</span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

          </aside>

          <div className="flex min-w-0 flex-col gap-4">
        <section className="flex flex-col gap-3">
          <div className="flex items-center gap-2 px-1 text-sm font-medium">
            <span>Привычки</span>
            <span className="flex-1" />
            <span style={{ color: "var(--hb-secondary)" }}>{scheduled.length}</span>
          </div>
          {scheduled.length === 0 && (
            <p className="py-10 text-center text-sm" style={{ color: "var(--hb-secondary)" }}>
              Пока нет привычек на этот день. Добавьте первую.
            </p>
          )}
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(19rem,1fr))]">
          {scheduled.map((habit) => {
            const done = doneOnSelected.has(habit.id);
            return (
              <HabitCard
                key={habit.id}
                icon={habit.icon}
                title={habit.title}
                subtitle={done ? "Выполнено" : scheduleText(habit.weekdays)}
                color={habitColorFor(habit.color)}
                streak={currentStreak(logsByHabit.get(habit.id) ?? new Set(), today)}
                done={done}
                onToggle={() => toggleHabit(habit)}
                onDelete={() => removeHabit(habit.id)}
              />
            );
          })}
          </div>
        </section>

        {showForm ? (
          <form onSubmit={addHabit} className="hb-card flex flex-col gap-3 p-4">
            <div className="flex gap-2">
              <input
                autoFocus
                value={icon}
                onChange={(e) => setIcon(e.target.value.slice(0, 2))}
                placeholder="🙂"
                aria-label="Эмодзи"
                className="w-14 rounded-xl border border-[var(--hb-line)] bg-transparent px-2 py-2 text-center text-lg outline-none focus:border-neutral-900"
              />
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Название привычки"
                aria-label="Название привычки"
                className="min-w-0 flex-1 rounded-xl border border-[var(--hb-line)] bg-transparent px-3 py-2 text-sm outline-none placeholder:text-neutral-400 focus:border-neutral-900"
              />
            </div>
            <div className="grid grid-cols-6 gap-2" role="radiogroup" aria-label="Цвет привычки">
              {HABIT_PALETTE.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={colorId === c.id}
                  aria-label={c.name}
                  title={c.name}
                  onClick={() => setColorId(c.id)}
                  className="flex h-9 items-center justify-center rounded-full transition-transform"
                  style={{
                    background: `linear-gradient(135deg, ${c.start}, ${c.end})`,
                    outline: colorId === c.id ? "2px solid #fff" : "none",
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
                className="flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
                style={{ background: BRAND_GRADIENT }}
              >
                <Plus size={14} /> Добавить
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm"
                style={{ color: "var(--hb-secondary)" }}
              >
                <X size={14} /> Отмена
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="flex items-center justify-center gap-1.5 rounded-[26px] border border-dashed border-[var(--hb-line)] py-3.5 text-sm transition-colors hover:border-neutral-400"
            style={{ color: "var(--hb-secondary)" }}
          >
            <Plus size={15} /> Добавить привычку
          </button>
        )}
          </div>
        </div>
      </div>

      {showAchievements && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Достижения" onClick={() => setShowAchievements(false)}>
          <div className="hb-root max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-[28px] p-5 sm:rounded-[28px]" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-2xl font-bold">Достижения</h2>
              <button type="button" onClick={() => setShowAchievements(false)} aria-label="Закрыть" className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--hb-soft)]">
                <X size={16} />
              </button>
            </div>
            <ul className="flex flex-col gap-2">
              {ACHIEVEMENTS.map((a) => {
                const has = earned.has(a.kind);
                return (
                  <li key={a.kind} className="hb-card flex items-center gap-3 p-3" style={{ opacity: has ? 1 : 0.5 }}>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl" style={{ background: has ? BRAND_GRADIENT : "var(--hb-soft)" }}>
                      {has ? a.icon : "🔒"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold">{a.title}</span>
                      <span className="block text-xs" style={{ color: "var(--hb-secondary)" }}>{a.subtitle}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      {currentUnlock && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6" role="dialog" aria-modal="true" aria-label="Новое достижение">
          <div className="hb-root w-full max-w-sm rounded-[28px] p-6 text-center">
            <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full text-5xl" style={{ background: BRAND_GRADIENT }}>
              {currentUnlock.icon}
            </div>
            <p className="mt-4 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--hb-secondary)" }}>Новое достижение</p>
            <h2 className="mt-1 text-2xl font-bold">{currentUnlock.title}</h2>
            <p className="mt-1 text-sm" style={{ color: "var(--hb-secondary)" }}>{currentUnlock.subtitle}</p>
            <button
              type="button"
              onClick={() => setUnlocked((queue) => queue.slice(1))}
              className="mt-6 w-full rounded-full py-3 text-base font-semibold"
              style={{ background: BRAND_GRADIENT }}
            >
              Продолжить
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
