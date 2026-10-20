'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, Dumbbell, Pencil } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import { WorkoutForm } from '@/components/health/HealthForms';
import { Empty, GlassPanel } from '@/components/home/HomeWidgets';
import { useWorkouts } from '@/hooks/useHealth';
import { labelOf, WORKOUT_KINDS } from '@/lib/health-catalog';
import { rawWorkoutLoad } from '@/lib/health-score-engine';

function Value({ label, value }) {
  return <div className="rounded-2xl bg-[var(--h-chip)] p-4"><p className="h-sub text-xs">{label}</p><p className="mt-1 text-xl font-light tabular-nums">{value ?? '—'}</p></div>;
}

export default function WorkoutDetailView({ id }) {
  const query = useWorkouts();
  const [editing, setEditing] = useState(false);
  const workout = (query.data ?? []).find((item) => item.id === id);

  if (query.isLoading) return <div className="space-y-4" aria-busy="true"><div className="home-skeleton-shimmer h-24 rounded-[1.35rem]" /><div className="home-skeleton-shimmer h-72 rounded-[1.35rem]" /></div>;
  if (!workout) return <div className="space-y-4"><Link href="/health/workouts" className="h-sub inline-flex items-center gap-1 text-sm"><ArrowLeft size={15} /> Тренировки</Link><Empty>Тренировка не найдена или ещё не попала в локальный кеш.</Empty></div>;

  const zones = workout.hr_zone_minutes;
  const zoneValues = [1, 2, 3, 4, 5].map((zone) => Number(zones?.[`zone${zone}`] ?? 0));
  const maxZone = Math.max(...zoneValues, 1);

  return <div className="w-full space-y-4 pb-8">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><Link href="/health/workouts" className="h-sub inline-flex items-center gap-1 text-sm"><ArrowLeft size={15} /> Тренировки</Link><h1 className="mt-2 text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">{workout.title || labelOf(WORKOUT_KINDS, workout.kind)}</h1><p className="h-sub mt-1 text-sm">{new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${workout.performed_on}T00:00:00`))}</p></div><button type="button" onClick={() => setEditing(true)} className="h-chip px-4 py-2 text-sm font-medium"><Pencil size={15} /> Изменить</button></header>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><Value label="Длительность" value={workout.duration_min != null ? `${workout.duration_min} мин` : null} /><Value label="Калории" value={workout.kcal != null ? `${workout.kcal} ккал` : null} /><Value label="Средний пульс" value={workout.avg_hr != null ? `${workout.avg_hr} уд/мин` : null} /><Value label="Ощущение нагрузки" value={workout.rpe != null ? `${workout.rpe} / 10` : null} /></div>
    <div className="grid gap-4 lg:grid-cols-2"><GlassPanel icon={Dumbbell} title="Тренировочная нагрузка"><p className="text-[38px] font-light">{Math.round(rawWorkoutLoad(workout) ?? 0)}</p><p className="h-sub mt-2 text-sm">Условные единицы по наиболее точным доступным данным: зоны → RPE → пульс → вид тренировки.</p></GlassPanel><GlassPanel icon={Dumbbell} title="Пульсовые зоны">{zoneValues.some(Boolean) ? <div className="flex h-32 items-end gap-3">{zoneValues.map((value, index) => <div key={index} className="flex flex-1 flex-col items-center gap-2"><span className="w-full rounded-lg bg-[var(--h-accent)]" style={{ height: `${Math.max(6, value / maxZone * 100)}%`, opacity: 0.45 + index * 0.12 }} /><span className="h-sub text-[10px]">Z{index + 1}</span></div>)}</div> : <Empty>Зоны появятся после расширенной синхронизации HealthKit.</Empty>}</GlassPanel></div>
    {workout.note && <GlassPanel icon={Dumbbell} title="Заметка"><p className="text-sm leading-relaxed">{workout.note}</p></GlassPanel>}
    <Modal open={editing} onClose={() => setEditing(false)} title="Изменить тренировку"><WorkoutForm initial={workout} onCancel={() => setEditing(false)} onSaved={() => setEditing(false)} /></Modal>
  </div>;
}
