'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { Trophy } from 'lucide-react';
import PageHeader from '@/components/ui/PageHeader';
import { CARD } from '@/components/ui/styles';
import { useArchiveItems } from '@/hooks/useArchive';
import { useAchievements, useGoalSteps, useGoals } from '@/hooks/useGoals';
import { useHealthMetrics, useWorkouts } from '@/hooks/useHealth';
import { useHomeCompletions, useHomeDone, useHomeHabits } from '@/hooks/useHome';
import { useProfile } from '@/hooks/useProfile';
import { useSkillSessions, useSkills } from '@/hooks/useSkills';
import { useAccounts, useAllMovements, useHoldings } from '@/hooks/useWealthera';
import { buildCharacter, characterName } from '@/lib/character';
import { capitalize, deltaLabel, formatCount, formatMoney } from '@/lib/character-format';
import { todayISO } from '@/lib/doit-dates';
import { formatHours } from '@/lib/health-scores';
import { greeting, levelInfo, xpFromCompletions } from '@/lib/habitly';
import { ageLabel, habitsToday, latestAchievement, latestMetric, nearestGoal } from '@/lib/home';
import { formatSpan } from '@/lib/skills-catalog';

const TREND_COLOR = { up: 'text-emerald-600', down: 'text-red-600', flat: 'text-neutral-400' };

function Row({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-t border-neutral-100 py-2.5 first:border-t-0 first:pt-0">
      <span className="text-sm text-neutral-500">{label}</span>
      <span className="text-right">{children}</span>
    </div>
  );
}

function NoData() {
  return <span className="text-sm text-neutral-400">нет данных</span>;
}

/** Значение показателя и подпись динамики к прошлому периоду. */
function IndicatorValue({ indicator, format, formatDelta }) {
  if (indicator.value === null) return <NoData />;
  const delta = indicator.previous === null ? null : indicator.value - indicator.previous;
  const label = deltaLabel(indicator.trend, delta, formatDelta ?? format);
  return (
    <>
      <span className="text-lg font-semibold">{format(indicator.value)}</span>
      {label && <span className={`ml-2 text-xs ${TREND_COLOR[indicator.trend]}`}>{label}</span>}
    </>
  );
}

function SphereCard({ title, period, href, children }) {
  return (
    <section className={`${CARD} p-5`}>
      <div className="mb-4 flex items-center gap-2">
        <h2 className="font-medium">{title}</h2>
        <span className="text-xs text-neutral-400">{period}</span>
        <Link href={href} className="ml-auto rounded-full bg-neutral-100 px-3 py-1 text-xs text-neutral-600 transition-colors hover:bg-neutral-200 hover:text-neutral-950">
          Открыть
        </Link>
      </div>
      {children}
    </section>
  );
}

function TodayTile({ href, label, children }) {
  return (
    <Link href={href} className={`${CARD} block p-4 transition-colors hover:border-neutral-300`}>
      <p className="mb-1.5 text-xs text-neutral-500">{label}</p>
      {children}
    </Link>
  );
}

function Bar({ percent }) {
  return (
    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-neutral-100">
      <div className="h-full rounded-full bg-neutral-950 transition-[width] duration-500" style={{ width: `${percent}%` }} />
    </div>
  );
}

export default function HomePage() {
  const profile = useProfile();
  const metrics = useHealthMetrics();
  const workouts = useWorkouts();
  const skills = useSkills();
  const sessions = useSkillSessions();
  const archive = useArchiveItems();
  const goals = useGoals();
  const steps = useGoalSteps();
  const achievements = useAchievements();
  const accounts = useAccounts();
  const holdings = useHoldings();
  const movements = useAllMovements();
  const habits = useHomeHabits();
  const done = useHomeDone();
  const completions = useHomeCompletions();

  const today = todayISO();
  const core = [metrics, workouts, skills, sessions, archive, goals, steps, achievements];
  const isLoading = core.some((query) => query.isLoading);
  const hasError = core.some((query) => query.isError);
  const wealthLoading = accounts.isLoading || holdings.isLoading || movements.isLoading;
  const wealthError = accounts.isError || holdings.isError || movements.isError;
  const me = profile.data?.[0];
  const name = characterName(me?.display_name, me?.email);

  const character = useMemo(
    () =>
      buildCharacter({
        today,
        name,
        metrics: metrics.data ?? [],
        workouts: workouts.data ?? [],
        accounts: accounts.data ?? [],
        holdings: holdings.data ?? [],
        movements: movements.data ?? [],
        skills: skills.data ?? [],
        sessions: sessions.data ?? [],
        archive: archive.data ?? [],
        goals: goals.data ?? [],
        steps: steps.data ?? [],
        achievements: achievements.data ?? [],
      }),
    [today, name, metrics.data, workouts.data, accounts.data, holdings.data, movements.data, skills.data, sessions.data, archive.data, goals.data, steps.data, achievements.data],
  );

  const habitsState = habitsToday(habits.data ?? [], (done.data ?? []).map((row) => row.habit_id), today);
  const goal = nearestGoal(goals.data ?? [], steps.data ?? [], today);
  const lastSleep = latestMetric(metrics.data ?? [], 'sleep_hours', today);
  const lastSteps = latestMetric(metrics.data ?? [], 'steps', today);
  const lastAchievement = latestAchievement(achievements.data ?? []);
  const level = completions.data ? levelInfo(xpFromCompletions(completions.data[0]?.count ?? 0)) : null;

  const dateLine = capitalize(
    new Date(`${today}T00:00:00`).toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }),
  );
  const { health, capital, skills: skillsSphere, knowledge } = character;
  const sleepDelta = (hours) => formatSpan(hours * 60);
  const habitsPercent = habitsState.total === 0 ? 0 : Math.round((habitsState.done / habitsState.total) * 100);

  return (
    <div>
      <PageHeader
        title={<span suppressHydrationWarning>{greeting(new Date().getHours(), name)}</span>}
        subtitle={dateLine}
      >
        {level && (
          <Link
            href="/doit/dashboard"
            className="flex items-center gap-2 rounded-full bg-neutral-100 py-1.5 pl-1.5 pr-4 text-xs text-neutral-700 transition-colors hover:bg-neutral-200"
            title="Уровень из «Привычек»"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-neutral-950 text-xs font-medium text-white">{level.level}</span>
            {level.title} · {level.currentXP} XP
          </Link>
        )}
      </PageHeader>

      {hasError && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          Не удалось загрузить часть данных. Обновите страницу.
        </p>
      )}

      {isLoading ? (
        <p className="text-sm text-neutral-500">Загрузка…</p>
      ) : (
        <div className="space-y-8">
          <section aria-label="Сегодня">
            <h2 className="mb-3 text-sm font-medium text-neutral-500">Сегодня</h2>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <TodayTile href="/doit/dashboard" label="Привычки">
                {habits.isLoading || done.isLoading ? (
                  <p className="text-sm text-neutral-400">Загрузка…</p>
                ) : habitsState.total === 0 ? (
                  <p className="text-sm text-neutral-400">На сегодня нет</p>
                ) : (
                  <>
                    <p className="text-xl font-semibold">
                      {habitsState.done} из {habitsState.total}
                    </p>
                    <Bar percent={habitsPercent} />
                  </>
                )}
              </TodayTile>

              <TodayTile href="/health" label="Сон">
                {lastSleep ? (
                  <>
                    <p className="text-xl font-semibold">{formatHours(lastSleep.value)}</p>
                    <p className="mt-0.5 text-xs text-neutral-500">{ageLabel(lastSleep.ageDays)}</p>
                  </>
                ) : (
                  <NoData />
                )}
              </TodayTile>

              <TodayTile href="/health" label="Шаги">
                {lastSteps ? (
                  <>
                    <p className="text-xl font-semibold">{formatCount(lastSteps.value)}</p>
                    <p className="mt-0.5 text-xs text-neutral-500">{ageLabel(lastSteps.ageDays)}</p>
                  </>
                ) : (
                  <NoData />
                )}
              </TodayTile>

              <TodayTile href="/goals" label="Ближайшая цель">
                {goal ? (
                  <>
                    <p className="truncate text-sm font-medium">{goal.title}</p>
                    <p className={`mt-0.5 text-xs ${goal.overdue ? 'text-red-600' : 'text-neutral-500'}`}>
                      {goal.percent}%{goal.overdue ? ' · срок прошёл' : ''}
                    </p>
                    <Bar percent={goal.percent} />
                  </>
                ) : (
                  <p className="text-sm text-neutral-400">Нет целей</p>
                )}
              </TodayTile>
            </div>
          </section>

          <section aria-label="Сферы жизни">
            <h2 className="mb-3 text-sm font-medium text-neutral-500">Сферы</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <SphereCard title="Здоровье" period="неделя" href="/health">
                <Row label="Сон в среднем">
                  <IndicatorValue indicator={health.sleepHours} format={formatHours} formatDelta={sleepDelta} />
                </Row>
                <Row label="Шаги в день">
                  <IndicatorValue indicator={health.steps} format={formatCount} />
                </Row>
                <Row label="Тренировки за 30 дней">
                  <IndicatorValue indicator={health.workouts} format={formatCount} />
                </Row>
              </SphereCard>

              <SphereCard title="Капитал" period="сейчас" href="/wealthera/dashboard">
                {wealthLoading ? (
                  <p className="text-sm text-neutral-400">Загрузка…</p>
                ) : wealthError || capital.totals.length === 0 ? (
                  <NoData />
                ) : (
                  <>
                    <Row label="Всего">
                      <div className="space-y-0.5">
                        {capital.totals.map((entry) => (
                          <div key={entry.currency} className="text-lg font-semibold">
                            {formatMoney(entry.total, entry.currency)}
                          </div>
                        ))}
                      </div>
                    </Row>
                    <Row label="Чистый вклад за 30 дней">
                      {capital.contribution.length === 0 ? (
                        <NoData />
                      ) : (
                        <div className="space-y-0.5">
                          {capital.contribution.map((entry) => (
                            <div key={entry.currency}>
                              <span className="text-lg font-semibold">
                                {entry.value > 0 ? '+' : entry.value < 0 ? '−' : ''}
                                {formatMoney(Math.abs(entry.value), entry.currency)}
                              </span>
                              {entry.trend && (
                                <span className={`ml-2 text-xs ${TREND_COLOR[entry.trend]}`}>
                                  {deltaLabel(entry.trend, entry.value - entry.previous, (n) => formatMoney(n, entry.currency))}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </Row>
                    <Row label="Счетов и активов">
                      <span className="text-lg font-semibold">{capital.accountsCount + capital.holdingsCount}</span>
                    </Row>
                  </>
                )}
              </SphereCard>

              <SphereCard title="Навыки" period="30 дней" href="/skills">
                <Row label="Практика">
                  <IndicatorValue indicator={skillsSphere.practiceMinutes} format={formatSpan} />
                </Row>
                <Row label="Активных навыков">
                  <span className="text-lg font-semibold">{skillsSphere.activeCount}</span>
                </Row>
                <Row label="Средний уровень">
                  {skillsSphere.averageLevel === null ? (
                    <NoData />
                  ) : (
                    <span className="text-lg font-semibold">{String(skillsSphere.averageLevel).replace('.', ',')} из 10</span>
                  )}
                </Row>
              </SphereCard>

              <SphereCard title="Знания" period="год и 30 дней" href="/archive">
                <Row label="Прочитано книг за год">
                  {knowledge.booksFinishedThisYear === null ? (
                    <NoData />
                  ) : (
                    <span className="text-lg font-semibold">{knowledge.booksFinishedThisYear}</span>
                  )}
                </Row>
                <Row label="Новых знаний за 30 дней">
                  <IndicatorValue indicator={knowledge.newKnowledge} format={formatCount} />
                </Row>
                <Row label="Читаю сейчас">
                  {knowledge.readingNow.length === 0 ? (
                    <span className="text-sm text-neutral-400">ничего</span>
                  ) : (
                    <span className="text-sm">{knowledge.readingNow.join(', ')}</span>
                  )}
                </Row>
              </SphereCard>
            </div>
          </section>

          <Link
            href="/achievements"
            className="flex items-center gap-3 rounded-full bg-neutral-100 px-5 py-3 text-sm transition-colors hover:bg-neutral-200"
          >
            <Trophy size={16} className="shrink-0 text-neutral-500" />
            <span className="min-w-0 flex-1 truncate">
              {lastAchievement ? (
                <>
                  Последнее достижение: <span className="font-medium">{lastAchievement.title}</span>
                  <span className="ml-1.5 text-xs text-neutral-500">
                    {new Date(`${lastAchievement.achieved_on}T00:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}
                  </span>
                </>
              ) : (
                'Достижений пока нет'
              )}
            </span>
            <span className="shrink-0 rounded-full bg-neutral-950 px-3 py-1 text-xs text-white">Все достижения</span>
          </Link>
        </div>
      )}
    </div>
  );
}
