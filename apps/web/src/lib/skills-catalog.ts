export const SKILL_STATUSES: { key: string; label: string }[] = [
  { key: "active", label: "Учу" },
  { key: "paused", label: "Пауза" },
  { key: "archived", label: "Архив" },
];

export const QUICK_MINUTES = [15, 30, 60];

export type SessionLike = { practiced_on: string; minutes: number };

export type SkillStats = {
  totalMinutes: number;
  last30Minutes: number;
  last7Minutes: number;
  lastPracticedOn: string | null;
  daysSinceLast: number | null;
};

/** Номер дня от начала эпохи: даты сравниваются без часовых поясов. */
function dayNumber(iso: string): number {
  return Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86400000);
}

/**
 * Итоги по занятиям одного навыка. «За 30 дней» и «за 7 дней» включают сегодняшний день.
 * Занятия с датой в будущем входят только в общую сумму.
 */
export function skillStats(sessions: SessionLike[], today: string): SkillStats {
  const t = dayNumber(today);
  let totalMinutes = 0;
  let last30Minutes = 0;
  let last7Minutes = 0;
  let lastPracticedOn: string | null = null;

  for (const session of sessions) {
    totalMinutes += session.minutes;
    const age = t - dayNumber(session.practiced_on);
    if (age < 0) continue;
    if (age < 30) last30Minutes += session.minutes;
    if (age < 7) last7Minutes += session.minutes;
    if (lastPracticedOn === null || session.practiced_on > lastPracticedOn) lastPracticedOn = session.practiced_on;
  }

  return {
    totalMinutes,
    last30Minutes,
    last7Minutes,
    lastPracticedOn,
    daysSinceLast: lastPracticedOn === null ? null : t - dayNumber(lastPracticedOn),
  };
}

/** 25 → «25 м», 220 → «3 ч 40 м», 1200 → «20 ч» (с 10 часов минуты не показываются). */
export function formatSpan(minutes: number): string {
  const total = Math.round(minutes);
  if (total <= 0) return "0 ч";
  if (total < 60) return `${total} м`;
  if (total >= 600) return `${Math.round(total / 60)} ч`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m === 0 ? `${h} ч` : `${h} ч ${m} м`;
}

/** Часы с одним знаком после запятой: 870 → «14,5». */
export function formatHours(minutes: number): string {
  return (Math.round((minutes / 60) * 10) / 10).toString().replace(".", ",");
}

/** День, дня, дней: 1 день, 2 дня, 5 дней, 21 день, 11 дней. */
function daysWord(n: number): string {
  const tail = Math.abs(n) % 100;
  const last = tail % 10;
  if (tail > 10 && tail < 20) return "дней";
  if (last === 1) return "день";
  if (last >= 2 && last <= 4) return "дня";
  return "дней";
}

export function daysAgoLabel(days: number | null): string {
  if (days === null) return "ещё не занимался";
  if (days <= 0) return "занимался сегодня";
  if (days === 1) return "занимался вчера";
  return `занимался ${days} ${daysWord(days)} назад`;
}

/** 10 делений уровня: заполненные (уже есть), до цели (ещё предстоит), пустые. */
export function levelSegments(level: number | null, target: number | null): ("filled" | "target" | "empty")[] {
  const current = level ?? 0;
  const goal = target ?? 0;
  return Array.from({ length: 10 }, (_, index) => {
    const n = index + 1;
    if (n <= current) return "filled";
    if (n <= goal) return "target";
    return "empty";
  });
}
