'use client';

import { useMemo } from 'react';
import { useArchiveItems } from '@/hooks/useArchive';
import { useGoalSteps, useGoals, useAchievements } from '@/hooks/useGoals';
import { useHealthMetrics, useWorkouts } from '@/hooks/useHealth';
import { useProfile } from '@/hooks/useProfile';
import { useSkillSessions, useSkills } from '@/hooks/useSkills';
import { useAccounts, useAllMovements, useHoldings } from '@/hooks/useWealthera';
import { buildCharacter, characterName } from '@/lib/character';
import { capitalize, deltaLabel, formatCount, formatMoney } from '@/lib/character-format';
import { formatHours } from '@/lib/health-scores';
import { formatSpan } from '@/lib/skills-catalog';
import { todayISO } from '@/lib/doit-dates';

const TREND_COLOR = { up: 'text-emerald-600', down: 'text-red-600', flat: 'text-neutral-400' };

function Row({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-t py-2 first:border-t-0">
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

function SphereGoals({ data }) {
  return (
    <>
      <p className="mb-1 mt-3 text-xs font-medium text-neutral-500">Цели сферы</p>
      {data.goals.length === 0 ? (
        <p className="text-sm text-neutral-400">Нет целей</p>
      ) : (
        <ul className="space-y-2">
          {data.goals.map((goal) => (
            <li key={goal.id}>
              <div className="flex justify-between gap-2 text-sm">
                <span className="min-w-0 truncate">{goal.title}</span>
                <span className={`shrink-0 text-xs ${goal.overdue ? 'text-red-600' : 'text-neutral-500'}`}>
                  {goal.percent}%
                </span>
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-neutral-100">
                <div className="h-full rounded-full bg-neutral-900" style={{ width: `${goal.percent}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="mb-1 mt-3 text-xs font-medium text-neutral-500">Достижения</p>
      {data.achievements.length === 0 ? (
        <p className="text-sm text-neutral-400">Пока нет</p>
      ) : (
        <ul className="space-y-1">
          {data.achievements.map((achievement) => (
            <li key={achievement.id} className="text-sm">
              {achievement.title}
              <span className="ml-1.5 text-xs text-neutral-400">
                {new Date(`${achievement.achievedOn}T00:00:00`).toLocaleDateString('ru-RU', {
                  day: 'numeric',
                  month: 'long',
                })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Card({ title, period, children }) {
  return (
    <section className="rounded-xl border p-4">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-semibold">{title}</h2>
        <span className="text-xs text-neutral-400">{period}</span>
      </div>
      {children}
    </section>
  );
}

export default function CharacterPage() {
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

  const today = todayISO();
  const core = [metrics, workouts, skills, sessions, archive, goals, steps, achievements];
  const isLoading = core.some((query) => query.isLoading);
  const hasError = core.some((query) => query.isError);
  const wealthLoading = accounts.isLoading || holdings.isLoading || movements.isLoading;
  const wealthError = accounts.isError || holdings.isError || movements.isError;
  const me = profile.data?.[0];

  const character = useMemo(
    () =>
      buildCharacter({
        today,
        name: characterName(me?.display_name, me?.email),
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
    [today, me, metrics.data, workouts.data, accounts.data, holdings.data, movements.data, skills.data, sessions.data, archive.data, goals.data, steps.data, achievements.data],
  );

  const dateLine = capitalize(
    new Date(`${today}T00:00:00`).toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }),
  );
  const { health, capital, skills: skillsSphere, knowledge, spheres } = character;
  const sleepDelta = (hours) => formatSpan(hours * 60);

  return (
    <div>
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-lg font-semibold text-white">
          {character.name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold">{character.name}</h1>
          <p className="text-xs text-neutral-500">
            {dateLine} · эта неделя и последние 30 дней, в сравнении с предыдущими
          </p>
        </div>
      </div>

      {hasError && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          Не удалось загрузить часть данных. Обновите страницу.
        </p>
      )}

      {isLoading ? (
        <p className="text-sm text-neutral-500">Загрузка…</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <Card title="Здоровье" period="неделя">
            <Row label="Сон в среднем">
              <IndicatorValue indicator={health.sleepHours} format={formatHours} formatDelta={sleepDelta} />
            </Row>
            <Row label="Шаги в день">
              <IndicatorValue indicator={health.steps} format={formatCount} />
            </Row>
            <Row label="Тренировки за 30 дней">
              <IndicatorValue indicator={health.workouts} format={formatCount} />
            </Row>
            <SphereGoals data={spheres.health} />
          </Card>

          <Card title="Капитал" period="сейчас">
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
            <SphereGoals data={spheres.capital} />
          </Card>

          <Card title="Навыки" period="30 дней">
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
                <span className="text-lg font-semibold">
                  {String(skillsSphere.averageLevel).replace('.', ',')} из 10
                </span>
              )}
            </Row>
            <SphereGoals data={spheres.skills} />
          </Card>

          <Card title="Знания" period="год и 30 дней">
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
            <SphereGoals data={spheres.knowledge} />
          </Card>

          {(spheres.other.goals.length > 0 || spheres.other.achievements.length > 0) && (
            <section className="rounded-xl border p-4 sm:col-span-2">
              <h2 className="font-semibold">Другое</h2>
              <p className="text-xs text-neutral-400">Цели и достижения без сферы</p>
              <SphereGoals data={spheres.other} />
            </section>
          )}
        </div>
      )}
    </div>
  );
}
