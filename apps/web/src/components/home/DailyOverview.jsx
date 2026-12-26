import Link from 'next/link';
import { Activity, ArrowUpRight, CheckCircle2, Circle, ListChecks, Target } from 'lucide-react';
import { GlassPanel, Empty } from './HomeWidgets';
import { dailyQuests, goalFocus, whoopMetric } from '@/lib/home-command';
import { ageLabel } from '@/lib/home';
import { XP_PER_COMPLETION } from '@/lib/habitly';
import { formatHours } from '@/lib/health-scores';
import { formatCount } from '@/lib/character-format';

function SectionLink({ href, children }) {
  return <Link href={href} className="h-chip mt-3 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium">{children}<ArrowUpRight size={13} /></Link>;
}

function Progress({ value, label }) {
  return <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-[var(--h-dim)]"><div className="h-full rounded-full bg-[var(--h-accent)] transition-[width]" style={{ width: `${value}%` }} /></div>;
}

function HealthValue({ label, value, caption }) {
  return <div className="min-w-0 rounded-2xl bg-[var(--h-chip)] p-2.5 sm:p-3">
    <p className="h-sub text-[11px]">{label}</p>
    <p className="mt-1 text-[19px] font-light sm:text-[23px] leading-tight tabular-nums">{value ?? '—'}</p>
    <p className="h-sub mt-1 text-[10px]">{caption}</p>
  </div>;
}

export function DailyHealth({ whoop, metrics, steps, sleep, heart }) {
  const records = whoop.data ?? [];
  const values = [
    ['Восстановление', whoopMetric(records, 'recovery', 'recovery_score', 100), '%'],
    ['Нагрузка', whoopMetric(records, 'cycle', 'strain', 21), ''],
    ['Выполнение сна', whoopMetric(records, 'sleep', 'sleep_performance_percentage', 100), '%'],
  ];
  return <GlassPanel icon={Activity} title="Состояние организма">
    <div className="flex items-center justify-between gap-2"><p className="h-sub text-xs font-medium">WHOOP</p><Link className="h-accent text-xs" href="/health/whoop">Подробнее ↗</Link></div>
    {whoop.error ? <Empty>Не удалось загрузить WHOOP</Empty> : <div className="mt-2 grid grid-cols-3 gap-1.5 sm:gap-2">
      {values.map(([label, point, unit]) => <HealthValue key={label} label={label} value={point ? `${Math.round(point.value * 10) / 10}${unit}` : null} caption={point ? new Date(point.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) : whoop.isLoading ? 'Загрузка…' : 'Нет данных'} />)}
    </div>}
    <div className="mt-4 flex items-center justify-between gap-2"><p className="h-sub text-xs font-medium">Данные здоровья LIFERA</p><Link className="h-accent text-xs" href="/health">Подробнее ↗</Link></div>
    {metrics.error ? <Empty>Не удалось загрузить показатели</Empty> : <div className="mt-2 grid grid-cols-3 gap-1.5 sm:gap-2">
      <HealthValue label="Шаги" value={steps ? formatCount(steps.value) : null} caption={steps ? ageLabel(steps.ageDays) : metrics.isLoading ? 'Загрузка…' : 'Нет данных'} />
      <HealthValue label="Сон" value={sleep ? formatHours(sleep.value).replaceAll(' ', '\u00a0') : null} caption={sleep ? ageLabel(sleep.ageDays) : metrics.isLoading ? 'Загрузка…' : 'Нет данных'} />
      <HealthValue label="Пульс покоя" value={heart ? Math.round(heart.value) : null} caption={heart ? `уд/мин · ${ageLabel(heart.ageDays)}` : metrics.isLoading ? 'Загрузка…' : 'Нет данных'} />
    </div>}
  </GlassPanel>;
}

export function DailyQuests({ habits, done, today }) {
  const quests = dailyQuests(habits.data ?? [], (done.data ?? []).map((row) => row.habit_id), today);
  const completed = quests.filter((quest) => quest.completed).length;
  return <GlassPanel icon={ListChecks} title="План на сегодня">
    {habits.error || done.error ? <Empty>Не удалось загрузить привычки</Empty> : habits.isLoading || done.isLoading ? <Empty>Загрузка…</Empty> : <>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-xl font-medium tabular-nums">{completed} / {quests.length} <span className="h-sub text-xs font-normal">выполнено</span></p>
        <span className="h-accent text-xs font-medium">+{completed * XP_PER_COMPLETION} XP</span>
      </div>
      <div className="mt-2"><Progress value={quests.length ? Math.round(completed / quests.length * 100) : 0} label="Выполнение плана" /></div>
      <p className="h-sub mt-2 text-xs">{quests.length - completed > 0 ? `Ещё ${(quests.length - completed) * XP_PER_COMPLETION} XP доступно сегодня` : quests.length ? 'План выполнен!' : 'На сегодня нет запланированных привычек'}</p>
      <div className="mt-3 max-h-[20rem] space-y-1 overflow-y-auto">
        {quests.map((quest) => <Link key={quest.id} href="/doit/dashboard" className="flex min-h-11 items-center gap-2 rounded-xl px-2 py-2 hover:bg-[var(--h-chip)]">
          {quest.completed ? <CheckCircle2 size={19} className="shrink-0 text-[var(--h-ok)]" /> : <Circle size={19} className="h-sub shrink-0" />}
          <span className={`min-w-0 flex-1 text-sm ${quest.completed ? 'h-sub line-through' : ''}`}>{quest.title || 'Привычка'}</span>
          <span className="h-sub shrink-0 text-[11px]">{quest.completed ? 'Готово' : `+${XP_PER_COMPLETION} XP`}</span>
        </Link>)}
      </div>
    </>}
    <SectionLink href="/doit/dashboard">Открыть привычки</SectionLink>
  </GlassPanel>;
}

export function GoalFocus({ goals, steps, today }) {
  const active = goalFocus(goals.data ?? [], steps.data ?? [], today);
  return <GlassPanel icon={Target} title="Фокус на целях" period={`${active.length} в работе`}>
    {goals.error || steps.error ? <Empty>Не удалось загрузить цели</Empty> : goals.isLoading || steps.isLoading ? <Empty>Загрузка…</Empty> : active.length ? <div className="space-y-4">
      {active.slice(0, 3).map((goal) => <Link href="/goals" key={goal.id} className="block rounded-xl hover:bg-[var(--h-chip)]">
        <div className="flex items-baseline justify-between gap-2"><p className="min-w-0 text-sm font-medium">{goal.title}</p><p className="h-accent shrink-0 text-xs tabular-nums">{goal.basis === 'none' ? '—' : `${goal.percent}%`}</p></div>
        <div className="mt-2"><Progress value={goal.percent} label={goal.title} /></div>
        {goal.overdue && <p className="mt-1 text-xs text-[var(--h-danger)]">Срок прошёл</p>}
        {goal.next && <p className="h-sub mt-2 text-xs leading-relaxed">Следующий шаг · {goal.next}</p>}
      </Link>)}
    </div> : <Empty>Нет активных целей</Empty>}
    <SectionLink href="/goals">Все цели</SectionLink>
  </GlassPanel>;
}
