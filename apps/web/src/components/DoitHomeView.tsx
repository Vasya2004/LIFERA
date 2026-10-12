"use client";

import { useEffect, useRef, useState } from "react";
import { BarChart3, Check, Flame, Plus, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { WEEKDAY_LABELS, computeStreak, toISODate } from "@/lib/doit-dates";
import { Card } from "@/components/ui/Card";
import { ColorPicker, HABIT_COLORS } from "@/components/ui/ColorPicker";
import { DEFAULT_DAILY_HABITS } from "@/lib/doit-default-habits";
import type { DailyHabit, DailyHabitLog } from "@/lib/doit/database.types";

const WEEKDAY_FULL = [
  "Воскресенье",
  "Понедельник",
  "Вторник",
  "Среда",
  "Четверг",
  "Пятница",
  "Суббота",
];

function softBg(color: string | null) {
  return `color-mix(in srgb, ${color || "var(--accent)"} 16%, var(--surface))`;
}

export default function DoitHomeView({
  initialHabits,
  initialLogs,
  today,
}: {
  initialHabits: DailyHabit[];
  initialLogs: DailyHabitLog[];
  today: string;
}) {
  const supabase = createClient();
  const [habits, setHabits] = useState(initialHabits);
  const [logs, setLogs] = useState(initialLogs);
  const [showForm, setShowForm] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [title, setTitle] = useState("");
  const [icon, setIcon] = useState("");
  const [color, setColor] = useState(HABIT_COLORS[0]);
  const [submitting, setSubmitting] = useState(false);
  const seeded = useRef(false);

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

  const todaysWeekday = new Date().getDay();
  const scheduledToday = habits.filter((h) => h.weekdays.includes(todaysWeekday));
  const doneTodayIds = new Set(
    logs.filter((l) => l.log_date === today).map((l) => l.habit_id)
  );
  const doneTodayCount = scheduledToday.filter((h) => doneTodayIds.has(h.id)).length;
  const progressPct =
    scheduledToday.length === 0 ? 0 : Math.round((doneTodayCount / scheduledToday.length) * 100);

  const logsByHabit = new Map<string, Set<string>>();
  for (const log of logs) {
    if (!logsByHabit.has(log.habit_id)) logsByHabit.set(log.habit_id, new Set());
    logsByHabit.get(log.habit_id)!.add(log.log_date);
  }

  const habitsWithStreak = habits.map((h) => ({
    habit: h,
    streak: computeStreak(logsByHabit.get(h.id) ?? new Set()),
  }));

  const last7Days = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d;
  });

  async function toggleHabit(habit: DailyHabit) {
    const isDone = doneTodayIds.has(habit.id);

    if (isDone) {
      const log = logs.find((l) => l.habit_id === habit.id && l.log_date === today);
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
        log_date: today,
        completed_at: new Date().toISOString(),
        note: null,
      };
      setLogs([...logs, optimistic]);

      const { data } = await supabase
        .from("daily_habit_logs")
        .insert({ habit_id: habit.id, user_id: user.id, log_date: today })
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

    const { data, error } = await supabase
      .from("daily_habits")
      .insert({
        title: title.trim(),
        icon: icon.trim() || null,
        color,
        user_id: user.id,
      })
      .select()
      .single();

    setSubmitting(false);

    if (!error && data) {
      setHabits([...habits, data]);
      setTitle("");
      setIcon("");
      setColor(HABIT_COLORS[0]);
      setShowForm(false);
    }
  }

  async function removeHabit(id: string) {
    setHabits(habits.filter((h) => h.id !== id));
    await supabase.from("daily_habits").update({ is_archived: true }).eq("id", id);
  }

  const visibleHabits = habits.filter((h) => h.weekdays.includes(todaysWeekday));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Привычки</h1>
            <p className="text-sm text-muted mt-0.5">
              {WEEKDAY_FULL[todaysWeekday]} · выполнено {doneTodayCount} из {scheduledToday.length}
            </p>
          </div>
          <button
            onClick={() => setShowStats((v) => !v)}
            className={`flex items-center gap-1.5 shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
              showStats
                ? "bg-accent text-accent-foreground"
                : "bg-accent-soft text-accent hover:opacity-80"
            }`}
          >
            <BarChart3 size={14} className="shrink-0" />
            Статистика
          </button>
        </div>

        <div className="h-1.5 w-full rounded-full bg-border overflow-hidden">
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {showStats && (
        <Card className="p-4 animate-[fadeIn_.15s_ease-out]">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-xs text-muted uppercase tracking-wide">Сегодня</p>
              <p className="text-3xl font-semibold mt-1 tracking-tight">
                {doneTodayCount}
                <span className="text-lg text-muted">/{scheduledToday.length}</span>
              </p>
            </div>
            <span className="text-sm font-medium text-accent">{progressPct}%</span>
          </div>

          <div className="mt-4 pt-4 border-t border-border">
            <p className="text-xs text-muted mb-2.5">Стрики</p>
            {habitsWithStreak.length === 0 ? (
              <p className="text-sm text-muted py-2">Нет привычек</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {habitsWithStreak.map(({ habit, streak }) => (
                  <li
                    key={habit.id}
                    className="flex items-center gap-2.5 rounded-lg px-1.5 py-1"
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: habit.color || "var(--accent)" }}
                    />
                    <span className="flex-1 text-sm truncate">{habit.title}</span>
                    <span
                      className={`flex items-center gap-1 text-xs font-medium shrink-0 ${
                        streak > 0 ? "text-accent" : "text-muted"
                      }`}
                    >
                      <Flame size={12} className={streak > 0 ? "fill-accent/20" : ""} />
                      {streak}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-border">
            <p className="text-xs text-muted mb-2.5">Последние 7 дней</p>
            <div className="flex gap-1.5">
              {last7Days.map((d) => {
                const iso = toISODate(d);
                const isToday = iso === today;
                const doneCount = habits.filter((h) => logsByHabit.get(h.id)?.has(iso)).length;
                const scheduledCount = habits.filter((h) => h.weekdays.includes(d.getDay())).length;
                const ratio = scheduledCount === 0 ? 0 : doneCount / scheduledCount;
                return (
                  <div key={iso} className="flex-1 flex flex-col items-center gap-1.5">
                    <div
                      className={`w-full h-9 rounded-lg transition-colors ${
                        isToday ? "ring-2 ring-accent/50 ring-offset-1 ring-offset-surface" : ""
                      }`}
                      style={{
                        backgroundColor:
                          ratio === 0
                            ? "var(--border)"
                            : `color-mix(in srgb, var(--accent) ${Math.round(ratio * 100)}%, var(--border))`,
                      }}
                      title={`${doneCount}/${scheduledCount}`}
                    />
                    <span className="text-[10px] text-muted">{WEEKDAY_LABELS[d.getDay()]}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>
      )}

      <ul className="flex flex-col gap-2">
        {visibleHabits.length === 0 && (
          <li className="text-sm text-muted py-10 text-center">
            Пока нет привычек на сегодня. Добавьте первую.
          </li>
        )}
        {visibleHabits.map((habit) => {
          const done = doneTodayIds.has(habit.id);
          return (
            <Card
              key={habit.id}
              className={`flex items-center gap-3 px-3.5 py-3 group transition-colors ${
                done ? "border-transparent" : "hover:border-accent/30"
              }`}
              style={{ backgroundColor: done ? softBg(habit.color) : undefined }}
            >
              <button
                onClick={() => toggleHabit(habit)}
                className="h-7 w-7 shrink-0 rounded-full border-2 flex items-center justify-center transition-all"
                style={{
                  borderColor: habit.color || "var(--accent)",
                  backgroundColor: done ? habit.color || "var(--accent)" : "transparent",
                }}
                aria-label="toggle"
              >
                {done && <Check size={14} className="text-white" strokeWidth={3} />}
              </button>

              {habit.icon && (
                <span
                  className="h-8 w-8 shrink-0 rounded-lg flex items-center justify-center text-base leading-none"
                  style={{ backgroundColor: softBg(habit.color) }}
                >
                  {habit.icon}
                </span>
              )}

              <span className={`flex-1 text-sm ${done ? "line-through text-muted" : ""}`}>
                {habit.title}
              </span>

              <button
                onClick={() => removeHabit(habit.id)}
                className="shrink-0 h-7 w-7 flex items-center justify-center rounded-full text-muted opacity-0 group-hover:opacity-100 hover:text-danger hover:bg-danger/10 transition-all"
                aria-label="удалить"
              >
                <Trash2 size={14} />
              </button>
            </Card>
          );
        })}
      </ul>

      {showForm ? (
        <Card className="p-4">
          <form onSubmit={addHabit} className="flex flex-col gap-3">
            <div className="flex gap-2">
              <input
                autoFocus
                value={icon}
                onChange={(e) => setIcon(e.target.value.slice(0, 2))}
                placeholder="🙂"
                className="w-14 text-center rounded-lg border border-border bg-transparent px-2 py-2 text-lg outline-none focus:border-accent"
              />
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Название привычки"
                className="flex-1 rounded-lg border border-border bg-transparent px-3 py-2 text-sm outline-none focus:border-accent"
              />
            </div>
            <ColorPicker value={color} onChange={setColor} />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="flex items-center gap-1.5 rounded-lg bg-accent text-accent-foreground px-4 py-2 text-sm font-medium disabled:opacity-50 hover:opacity-90 transition-opacity"
              >
                <Plus size={14} />
                Добавить
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm text-muted hover:text-foreground transition-colors"
              >
                <X size={14} />
                Отмена
              </button>
            </div>
          </form>
        </Card>
      ) : (
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border py-3 text-sm text-muted hover:text-accent hover:border-accent/40 transition-colors"
        >
          <Plus size={15} />
          Добавить привычку
        </button>
      )}
    </div>
  );
}
