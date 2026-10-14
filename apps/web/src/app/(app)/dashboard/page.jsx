'use client';

import { useMemo } from 'react';
import { Brain, CalendarRange, Footprints, Heart, HeartPulse, ListChecks, MoonStar, Target, Trophy, Wallet, Zap } from 'lucide-react';
import HomePortrait from '@/components/home/HomePortrait';
import { useWeeklyReview } from '@/hooks/useWeekly';
import { tileWeekOffset, weekLabel } from '@/lib/weekly';
import { Bars, AreaChart, CountUp, Empty, GlassCard, HeartLine, TickGauge, Waveform, Waves } from '@/components/home/HomeWidgets';
import { cumulativeSeries, currencyTotals, movementsByCurrency } from '@/lib/capital';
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
import { formatHours, latestRecovery } from '@/lib/health-scores';
import { greeting, levelInfo, xpFromCompletions } from '@/lib/habitly';
import { ageLabel, habitsToday, latestAchievement, latestMetric, nearestGoal, practiceSeries, recentSeries, weekdayLetter } from '@/lib/home';
import { formatSpan } from '@/lib/skills-catalog';

const TREND_COLOR = { up: 'text-[var(--h-ok)]', down: 'text-[var(--h-danger)]', flat: 'h-sub' };

function Stat({ label, children }) {
  return (
    <div className="min-w-0">
      <p className="h-sub text-[10px]">{label}</p>
      <p className="mt-0.5 truncate text-[15px]">{children}</p>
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
  const reviewOffset = tileWeekOffset(today);
  const review = useWeeklyReview(reviewOffset ?? 0).report;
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

  const metricRows = metrics.data ?? [];
  const stepsWeek = recentSeries(metricRows, 'steps', today, 7);
  const sleepWeek = recentSeries(metricRows, 'sleep_hours', today, 7);
  const heartWeek = recentSeries(metricRows, 'resting_hr', today, 7);
  const heartValues = heartWeek.map((p) => p.value).filter((v) => v !== null);
  const heartRange =
    heartValues.length >= 2
      ? { min: Math.round(Math.min(...heartValues)), max: Math.round(Math.max(...heartValues)), avg: Math.round(heartValues.reduce((sum, v) => sum + v, 0) / heartValues.length) }
      : null;
  const lastSteps = latestMetric(metricRows, 'steps', today);
  const lastSleep = latestMetric(metricRows, 'sleep_hours', today);
  const lastHeart = latestMetric(metricRows, 'resting_hr', today);
  const recovery = latestRecovery(metricRows);
  const labels = stepsWeek.map((point) => weekdayLetter(point.day));

  const practice = practiceSeries(sessions.data ?? [], today, 30);
  const practiceMinutes = practice.reduce((sum, point) => sum + (point.value ?? 0), 0);

  const habitsState = habitsToday(habits.data ?? [], (done.data ?? []).map((row) => row.habit_id), today);
  const habitsFraction = habitsState.total === 0 ? 0 : habitsState.done / habitsState.total;
  const goal = nearestGoal(goals.data ?? [], steps.data ?? [], today);
  const lastAchievement = latestAchievement(achievements.data ?? []);
  const level = completions.data ? levelInfo(xpFromCompletions(completions.data[0]?.count ?? 0)) : null;

  const dateLine = capitalize(new Date(`${today}T00:00:00`).toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }));
  const { health, capital, skills: skillsSphere } = character;
  const movementsByCur = useMemo(
    () =>
      movementsByCurrency(
        [...(movements.data ?? [])].sort((a, b) => String(a.occurred_at).localeCompare(String(b.occurred_at))),
        accounts.data ?? [],
      ),
    [movements.data, accounts.data],
  );
  const sleepDelta = (hours) => formatSpan(hours * 60);
  const sleepChange = health.sleepHours.value === null || health.sleepHours.previous === null ? null : health.sleepHours.value - health.sleepHours.previous;
  const sleepChangeLabel = deltaLabel(health.sleepHours.trend, sleepChange, sleepDelta);

  return (
    <div className="home-content text-[var(--h-text)]">
      <div className="mx-auto w-full max-w-[120rem] px-5 pb-10 pt-6 sm:px-8 lg:px-10 2xl:px-12">
        <header className="mb-6 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="break-words text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">
              <span suppressHydrationWarning>{greeting(new Date().getHours(), name)}</span>
            </h1>
            <p className="h-sub mt-1 text-sm">{dateLine}</p>
          </div>
        </header>

        {hasError && (
          <p className="mb-4 rounded-2xl border border-red-300/60 bg-red-500/15 px-4 py-2 text-sm">Не удалось загрузить часть данных. Обновите страницу.</p>
        )}

        {isLoading ? (
          <p className="h-sub text-sm">Загрузка…</p>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] 2xl:grid-cols-[20rem_minmax(0,1fr)]">
              <HomePortrait name={name} level={level} habits={habitsState} />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
              <GlassCard icon={Footprints} title="Шаги" period="7 дней" href="/health" className="lg:col-span-2" delay={0}>
                {lastSteps ? (
                  <>
                    <p className="text-[26px] font-light leading-none">
                      <CountUp value={lastSteps.value} format={(n) => formatCount(n)} /> <span className="h-sub text-xs">{ageLabel(lastSteps.ageDays)}</span>
                    </p>
                    <Bars values={stepsWeek.map((p) => p.value)} labels={labels} />
                  </>
                ) : (
                  <Empty />
                )}
              </GlassCard>

              <GlassCard icon={MoonStar} title="Сон" period="7 дней" href="/health" className="lg:col-span-2" delay={60}>
                {lastSleep ? (
                  <>
                    <p className="text-[26px] font-light leading-none">
                      {formatHours(lastSleep.value)} <span className="h-sub text-xs">{ageLabel(lastSleep.ageDays)}</span>
                    </p>
                    <AreaChart values={sleepWeek.map((p) => p.value)} />
                    {sleepChangeLabel && (
                      <p className={`mt-1 text-[11px] ${TREND_COLOR[health.sleepHours.trend]}`}>{sleepChangeLabel} к прошлой неделе</p>
                    )}
                  </>
                ) : (
                  <Empty />
                )}
              </GlassCard>

              <GlassCard icon={HeartPulse} title="Пульс покоя" period="7 дней" href="/health" className="lg:col-span-2" delay={120}>
                {lastHeart ? (
                  <>
                    <p className="flex items-center gap-2 text-[26px] font-light leading-none">
                      <Heart size={18} fill="var(--h-accent)" stroke="none" className="h-beat shrink-0" style={{ animationDuration: `${60 / Math.max(lastHeart.value, 30)}s` }} />
                      <span>
                        <CountUp value={Math.round(lastHeart.value)} format={(n) => formatCount(n)} />{' '}
                        <span className="h-sub text-xs">уд/мин · {ageLabel(lastHeart.ageDays)}</span>
                      </span>
                    </p>
                    <HeartLine />
                    {heartRange && (
                      <p className="h-sub mt-1 text-[11px]">
                        за неделю {heartRange.min}–{heartRange.max} · в среднем {heartRange.avg}
                      </p>
                    )}
                  </>
                ) : (
                  <Empty />
                )}
              </GlassCard>

              <GlassCard icon={Zap} title="Восстановление" href="/health" className="sm:col-span-1 lg:col-span-3" delay={240}>
                {recovery === null ? (
                  <Empty>нет данных: нужны пульс покоя и вариабельность пульса за несколько дней</Empty>
                ) : (
                  <div className="text-center">
                    <p className="h-accent text-[34px] font-light leading-none">
                      <CountUp value={recovery} format={(n) => `${Math.round(n)}%`} />
                    </p>
                    <p className="h-sub mt-1 text-[11px]">по пульсу и сну, к вашей норме</p>
                  </div>
                )}
                <div className="my-3">
                  <Waves />
                </div>
                <div className="flex justify-between gap-3">
                  <Stat label="Сон в среднем">{health.sleepHours.value === null ? 'нет данных' : formatHours(health.sleepHours.value)}</Stat>
                  <Stat label="Тренировок за 30 дней">{health.workouts.value === null ? 'нет данных' : formatCount(health.workouts.value)}</Stat>
                </div>
              </GlassCard>

              <GlassCard icon={Brain} title="Практика навыков" period="30 дней" href="/skills" className="sm:col-span-1 lg:col-span-3" delay={300}>
                <div className="text-center">
                  {practiceMinutes > 0 ? (
                    <p className="h-accent text-[34px] font-light leading-none">{formatSpan(practiceMinutes)}</p>
                  ) : (
                    <p className="h-sub text-[20px] font-light leading-none">нет данных</p>
                  )}
                  <p className="h-sub mt-1 text-[11px]">{practiceMinutes > 0 ? 'за 30 дней' : 'добавьте навык и занятие'}</p>
                </div>
                <Waveform values={practice.map((p) => p.value ?? 0)} />
                <div className="flex justify-between gap-3">
                  <Stat label="Активных навыков">{skillsSphere.activeCount}</Stat>
                  <Stat label="Средний уровень">{skillsSphere.averageLevel === null ? 'нет данных' : `${String(skillsSphere.averageLevel).replace('.', ',')} из 10`}</Stat>
                </div>
              </GlassCard>
            </div>
            </div>

            {reviewOffset !== null && review && review.hasData && (
              <GlassCard icon={CalendarRange} title="Итоги недели" period={weekLabel(review.bounds.from, review.bounds.to)} href="/review" delay={330}>
                <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                  <div className="min-w-0">
                    <p className="text-[17px] font-medium">{review.headline.title}</p>
                    <p className="h-sub mt-1 text-[12px]">{[review.headline.detail, review.headline.weak].filter(Boolean).join(' ')}</p>
                  </div>
                  <span className="h-chip px-3 py-1.5 text-xs">Открыть итоги →</span>
                </div>
              </GlassCard>
            )}

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <GlassCard icon={ListChecks} title="Привычки сегодня" href="/doit/dashboard" delay={180}>
              <div className="flex flex-col items-center justify-center gap-3 py-1">
                {habits.isLoading || done.isLoading ? (
                  <Empty>Загрузка…</Empty>
                ) : (
                  <>
                    <TickGauge
                      fraction={habitsFraction}
                      value={habitsState.total === 0 ? '—' : `${Math.round(habitsFraction * 100)}%`}
                      caption={habitsState.total === 0 ? 'на сегодня нет' : `${habitsState.done} из ${habitsState.total}`}
                    />
                    {level && (
                      <p className="h-sub text-center text-[11px]">
                        Уровень {level.level} · {level.title}
                        <br />
                        {level.ceilingXP === null ? `${level.currentXP} XP` : `${level.currentXP} из ${level.ceilingXP} XP до следующего`}
                      </p>
                    )}
                  </>
                )}
              </div>
            </GlassCard>

              <GlassCard icon={Wallet} title="Капитал" href="/wealthera/dashboard" delay={360}>
                {wealthLoading ? (
                  <Empty>Загрузка…</Empty>
                ) : wealthError || capital.totals.length === 0 ? (
                  <Empty />
                ) : (
                  <div className="space-y-4">
                    {currencyTotals(accounts.data ?? [], holdings.data ?? []).map((entry) => {
                      const series = cumulativeSeries(movementsByCur.get(entry.currency) ?? []);
                      const change = capital.contribution.find((c) => c.currency === entry.currency)?.value ?? 0;
                      const cashShare = entry.total > 0 ? Math.max(0, Math.min(100, (entry.cash / entry.total) * 100)) : 100;
                      return (
                        <div key={entry.currency}>
                          <div className="flex items-end justify-between gap-3">
                            <div className="min-w-0">
                              <p className="truncate text-[22px] font-light leading-tight">
                                <CountUp value={entry.total} format={(n) => formatMoney(n, entry.currency)} />
                              </p>
                              {change !== 0 && (
                                <span className={`h-chip mt-1 px-2 py-0.5 text-[11px] ${change > 0 ? 'text-[var(--h-ok)]' : 'text-[var(--h-danger)]'}`}>
                                  {change > 0 ? '▲ +' : '▼ −'}
                                  {formatMoney(Math.abs(change), entry.currency)} за 30 дн.
                                </span>
                              )}
                            </div>
                            {series.length > 1 && (
                              <div className="w-[38%] min-w-[4.5rem] shrink-0">
                                <AreaChart values={series} className="h-9 w-full overflow-visible" />
                              </div>
                            )}
                          </div>
                          <div className="mt-2 flex h-1.5 gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Доля счетов и портфеля">
                            <span className="h-reveal rounded-full" style={{ width: `${cashShare}%`, background: 'linear-gradient(90deg, var(--h-accent-2), var(--h-accent))' }} />
                            {entry.portfolio > 0 && <span className="h-reveal flex-1 rounded-full bg-[var(--h-line)]" />}
                          </div>
                          <div className="h-sub mt-1 flex justify-between text-[10px]">
                            <span>счета</span>
                            <span>портфель {entry.portfolio > 0 ? formatMoney(entry.portfolio, entry.currency) : 'пусто'}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </GlassCard>

              <GlassCard icon={Target} title="Ближайшая цель" href="/goals" delay={420}>
                {goal ? (
                  <>
                    <p className="truncate text-[17px]">{goal.title}</p>
                    <p className={`mt-1 text-[11px] ${goal.overdue ? 'text-[var(--h-danger)]' : 'h-sub'}`}>
                      {goal.percent}%{goal.overdue ? ' · срок прошёл' : ''}
                    </p>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full" style={{ background: 'var(--h-dim)' }}>
                      <div className="h-full rounded-full" style={{ width: `${goal.percent}%`, background: 'var(--h-accent)' }} />
                    </div>
                  </>
                ) : (
                  <Empty>нет целей</Empty>
                )}
              </GlassCard>

              <GlassCard icon={Trophy} title="Последнее достижение" href="/achievements" delay={480}>
                {lastAchievement ? (
                  <>
                    <p className="truncate text-[17px]">{lastAchievement.title}</p>
                    <p className="h-sub mt-1 text-[11px]">
                      {new Date(`${lastAchievement.achieved_on}T00:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}
                    </p>
                  </>
                ) : (
                  <Empty>пока нет</Empty>
                )}
              </GlassCard>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
