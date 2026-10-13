'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, ArrowRight, Brain, Dumbbell, Footprints, ListChecks, MoonStar, Target, Trophy } from 'lucide-react';
import { Bars, GlassPanel } from '@/components/home/HomeWidgets';
import { MAX_WEEKS_BACK, useWeeklyReview } from '@/hooks/useWeekly';
import { formatCount } from '@/lib/character-format';
import { formatHours } from '@/lib/health-scores';
import { formatSpan } from '@/lib/skills-catalog';
import { weekLabel } from '@/lib/weekly';

const LETTERS = ['В', 'П', 'В', 'С', 'Ч', 'П', 'С'];

function weekdayLetter(day) {
  return LETTERS[new Date(`${day}T00:00:00Z`).getUTCDay()];
}

/** Подпись изменения к прошлой неделе: зелёная, красная или нейтральная. */
function Delta({ children, good }) {
  if (good === null || good === undefined) return null;
  return <span className={`h-chip ml-2 px-2 py-0.5 align-middle text-[11px] ${good ? 'text-[var(--h-ok)]' : 'text-[var(--h-danger)]'}`}>{children}</span>;
}

function Big({ children }) {
  return <p className="text-[26px] font-light leading-none">{children}</p>;
}

function Sub({ children }) {
  return <p className="h-sub mt-2 text-xs">{children}</p>;
}

function NoData({ children = 'мало данных' }) {
  return <p className="h-sub text-sm">{children}</p>;
}

export default function ReviewPage() {
  const [offset, setOffset] = useState(0);
  const { report, isLoading, isError } = useWeeklyReview(offset);

  const header = (
    <header className="mb-6">
      <Link href="/dashboard" className="h-sub mb-3 inline-flex items-center gap-1.5 text-sm transition-colors hover:text-[var(--h-text)]">
        <ArrowLeft size={15} /> Главная
      </Link>
      <h1 className="text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">Итоги недели</h1>
      <p className="h-sub mt-1 text-sm">Что получилось за семь дней и как это соотносится с прошлой неделей.</p>
    </header>
  );

  if (isError) {
    return (
      <div>
        {header}
        <p className="rounded-2xl border border-red-300/60 bg-red-500/15 px-4 py-2 text-sm">Не удалось загрузить данные. Обновите страницу.</p>
      </div>
    );
  }
  if (isLoading || !report) {
    return (
      <div>
        {header}
        <p className="h-sub text-sm">Загрузка…</p>
      </div>
    );
  }

  const { bounds, sleepHours, steps, workouts, habits, goals, skills, achievements, headline } = report;
  const sleepDelta = sleepHours.value !== null && sleepHours.previous !== null ? Math.round((sleepHours.value - sleepHours.previous) * 60) : null;
  const stepsDelta = steps.value !== null && steps.previous !== null ? Math.round(steps.value - steps.previous) : null;
  const habitsDelta = habits.percent !== null && habits.previousPercent !== null ? habits.percent - habits.previousPercent : null;
  // Незаконченную неделю по тренировкам и практике с прошлой не сравниваем
  const skillsDelta = !bounds.isCurrent && (skills.previousMinutes > 0 || skills.minutes > 0) ? skills.minutes - skills.previousMinutes : null;
  const workoutsDelta = bounds.isCurrent ? 0 : workouts.count - workouts.previousCount;
  const letters = report.days.map(weekdayLetter);

  return (
    <div>
      {header}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setOffset((v) => Math.max(v - 1, -MAX_WEEKS_BACK))}
          disabled={offset <= -MAX_WEEKS_BACK}
          aria-label="Неделя раньше"
          className="h-chip p-2 transition-transform active:scale-95 disabled:opacity-40"
        >
          <ArrowLeft size={16} />
        </button>
        <span className="h-chip px-4 py-2 text-sm font-medium">{weekLabel(bounds.from, bounds.to)}</span>
        <button
          type="button"
          onClick={() => setOffset((v) => Math.min(v + 1, 0))}
          disabled={offset >= 0}
          aria-label="Неделя позже"
          className="h-chip p-2 transition-transform active:scale-95 disabled:opacity-40"
        >
          <ArrowRight size={16} />
        </button>
        {bounds.isCurrent && <span className="h-sub text-xs">эта неделя ещё идёт</span>}
      </div>

      <section className="h-glass h-rise mb-4 border-[color-mix(in_srgb,var(--h-accent)_45%,transparent)] bg-[linear-gradient(135deg,color-mix(in_srgb,var(--h-accent)_26%,transparent),color-mix(in_srgb,var(--h-accent-2)_8%,transparent))] p-5">
        <p className="text-[18px] font-medium">
          {headline.title}
          {headline.detail ? `: ${headline.detail.charAt(0).toLowerCase()}${headline.detail.slice(1)}` : ''}
        </p>
        {headline.weak && <p className="h-sub mt-1 text-sm">{headline.weak}</p>}
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <GlassPanel icon={MoonStar} title="Сон" delay={0}>
          {sleepHours.value === null ? (
            <NoData />
          ) : (
            <>
              <Big>
                {formatHours(sleepHours.value)}
                <Delta good={sleepDelta === null || sleepDelta === 0 ? null : sleepDelta > 0}>
                  {sleepDelta !== null && `${sleepDelta > 0 ? '+' : '−'}${Math.abs(sleepDelta)} м`}
                </Delta>
              </Big>
              <Sub>в среднем за ночь</Sub>
              <Bars values={report.sleepDaily} labels={letters} highlightLast={false} />
            </>
          )}
        </GlassPanel>

        <GlassPanel icon={Footprints} title="Шаги" delay={50}>
          {steps.value === null ? (
            <NoData />
          ) : (
            <>
              <Big>
                {formatCount(steps.value)}
                <Delta good={stepsDelta === null || stepsDelta === 0 ? null : stepsDelta > 0}>
                  {stepsDelta !== null && `${stepsDelta > 0 ? '+' : '−'}${formatCount(Math.abs(stepsDelta))}`}
                </Delta>
              </Big>
              <Sub>в среднем за день</Sub>
              <Bars values={report.stepsDaily} labels={letters} highlightLast={false} gold />
            </>
          )}
        </GlassPanel>

        <GlassPanel icon={Dumbbell} title="Тренировки" delay={100}>
          <Big>
            {workouts.count}
            <Delta good={workoutsDelta === 0 ? null : workoutsDelta > 0}>
              {workoutsDelta !== 0 && `${workoutsDelta > 0 ? '+' : '−'}${Math.abs(workoutsDelta)}`}
            </Delta>
          </Big>
          <Sub>
            {workouts.count === 0 ? 'за неделю тренировок нет' : `${formatSpan(workouts.minutes)} всего${workouts.kinds.length > 0 ? ` · ${workouts.kinds.join(', ')}` : ''}`}
          </Sub>
        </GlassPanel>

        <GlassPanel icon={ListChecks} title="Привычки" delay={150}>
          {habits.percent === null ? (
            <NoData>нет запланированных привычек</NoData>
          ) : (
            <>
              <Big>
                {habits.percent}%
                <Delta good={habitsDelta === null || habitsDelta === 0 ? null : habitsDelta > 0}>
                  {habitsDelta !== null && `${habitsDelta > 0 ? '+' : '−'}${Math.abs(habitsDelta)}%`}
                </Delta>
              </Big>
              <span className="mt-4 block h-1.5 overflow-hidden rounded-full bg-[var(--h-dim)]">
                <span className="block h-full rounded-full" style={{ width: `${habits.percent}%`, background: 'linear-gradient(90deg, var(--h-accent-2), var(--h-accent))' }} />
              </span>
              <Sub>
                {habits.done} из {habits.planned}
                {habits.bestStreak ? ` · лучшая серия: ${habits.bestStreak.title}, ${habits.bestStreak.days} дн.` : ''}
              </Sub>
            </>
          )}
        </GlassPanel>

        <GlassPanel icon={Target} title="Цели" delay={200}>
          <Big>{goals.stepsDone} {goals.stepsDone === 1 ? 'этап' : goals.stepsDone >= 2 && goals.stepsDone <= 4 ? 'этапа' : 'этапов'}</Big>
          <Sub>закрыто за неделю</Sub>
        </GlassPanel>

        <GlassPanel icon={Brain} title="Навыки" delay={250}>
          {skills.minutes === 0 ? (
            <NoData>занятий за неделю нет</NoData>
          ) : (
            <>
              <Big>
                {formatSpan(skills.minutes)}
                <Delta good={skillsDelta === null || skillsDelta === 0 ? null : skillsDelta > 0}>
                  {skillsDelta !== null && skillsDelta !== 0 && `${skillsDelta > 0 ? '+' : '−'}${formatSpan(Math.abs(skillsDelta))}`}
                </Delta>
              </Big>
              {skills.top && <Sub>больше всего: {skills.top.title}, {formatSpan(skills.top.minutes)}</Sub>}
            </>
          )}
        </GlassPanel>
      </div>

      <GlassPanel icon={Trophy} title="Новое за неделю" className="mt-4" delay={300}>
        {achievements.length === 0 ? (
          <NoData>новых достижений нет</NoData>
        ) : (
          <ul className="space-y-1 text-sm">
            {achievements.map((a) => (
              <li key={`${a.title}-${a.date}`}>{a.title}</li>
            ))}
          </ul>
        )}
      </GlassPanel>
    </div>
  );
}
