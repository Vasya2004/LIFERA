'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ListChecks, Settings, Target } from 'lucide-react';
import { PERIODS } from '@/lib/home-period';

const ACTIONS = [
  { href: '/doit/dashboard', label: 'Привычки', icon: ListChecks },
  { href: '/goals', label: 'Цели', icon: Target },
  { href: '/settings', label: 'Настройки', icon: Settings },
];

/** Переключатель периода на фото: подсветка плавно переезжает на выбранный пункт. */
function PeriodSwitch({ period, onChange }) {
  const index = Math.max(0, PERIODS.findIndex((item) => item.key === period));
  return (
    <div className="h-photo-chip relative flex w-full !rounded-full p-1" role="radiogroup" aria-label="Период данных">
      <span
        className="pointer-events-none absolute bottom-1 left-1 top-1 rounded-full bg-white/90 shadow-sm transition-transform duration-[450ms] [transition-timing-function:cubic-bezier(0.34,1.32,0.5,1)]"
        style={{ width: `calc((100% - 0.5rem) / ${PERIODS.length})`, transform: `translateX(${index * 100}%)` }}
        aria-hidden="true"
      />
      {PERIODS.map((item) => (
        <button
          key={item.key}
          type="button"
          role="radio"
          aria-checked={item.key === period}
          onClick={() => onChange(item.key)}
          className={`relative z-10 min-w-0 flex-1 truncate rounded-full px-1 py-1.5 text-[11px] font-medium transition-colors duration-300 sm:text-xs ${item.key === period ? 'text-[#17120d]' : 'text-white/85'}`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

/** Портрет на главной: фото на всю карточку, стеклянные плашки сверху и снизу, быстрые переходы и выбор периода данных. */
export default function HomePortrait({ name, level, habits, period, onPeriod }) {
  return (
    <section className="h-glass h-rise relative min-h-[20rem] overflow-hidden !p-0 lg:min-h-0">
      <Image
        src="/home/portrait.jpg"
        alt={name ? `Фото: ${name}` : 'Фото профиля'}
        fill
        priority
        sizes="(min-width: 1536px) 20rem, (min-width: 1024px) 17rem, 100vw"
        className="h-zoom object-cover object-[50%_12%]"
      />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(14,8,4,0.72)_0%,rgba(14,8,4,0.18)_38%,transparent_60%)]" />

      {level && (
        <Link href="/doit/dashboard" className="h-photo-chip absolute left-4 top-4 py-1.5 pl-1.5 pr-3.5 text-xs" title="Уровень из «Привычек»">
          <span className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium text-white" style={{ background: 'var(--h-accent)' }}>
            {level.level}
          </span>
          {level.title} · {level.currentXP} XP
        </Link>
      )}

      <div className="absolute inset-x-0 bottom-0 p-4 text-white">
        <div className="flex items-end justify-between gap-3 lg:flex-col lg:items-start">
          <div className="min-w-0">
            <p className="truncate text-[26px] font-medium leading-tight tracking-tight">{name}</p>
            {habits && habits.total > 0 && (
              <p className="mt-1 text-[13px] text-white/75">
                Сегодня {habits.done} из {habits.total} {habits.total === 1 ? 'привычка' : 'привычек'}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {ACTIONS.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} aria-label={label} title={label} className="h-photo-btn">
                <Icon size={18} strokeWidth={1.8} />
              </Link>
            ))}
          </div>
        </div>
        {onPeriod && (
          <div className="mt-3">
            <PeriodSwitch period={period} onChange={onPeriod} />
          </div>
        )}
      </div>
    </section>
  );
}
