'use client';

import Image from 'next/image';
import Link from 'next/link';
import { PERIODS } from '@/lib/home-period';

/** Переключатель периода на фото: подсветка плавно переезжает на выбранный пункт. */
export function PeriodSwitch({ period, onChange }) {
  const index = Math.max(0, PERIODS.findIndex((item) => item.key === period));
  return (
    <div className="h-chip relative flex w-full !rounded-full p-1" role="radiogroup" aria-label="Период данных">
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
          className={`relative z-10 min-w-0 flex-1 truncate rounded-full px-1 py-1.5 text-[11px] font-medium transition-colors duration-300 sm:text-xs ${item.key === period ? 'text-[#17120d]' : 'h-sub'}`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

/** Портрет на главной: компактное фото со стеклянными плашками уровня и периода. */
export default function HomePortrait({ name, level }) {
  return (
    <section className="h-glass h-rise h-portrait relative min-h-[13rem] overflow-hidden !p-0 sm:min-h-[14rem] lg:min-h-[17rem]">
      <Image
        src="/home/portrait.jpg"
        alt={name ? `Фото: ${name}` : 'Фото профиля'}
        fill
        priority
        sizes="(min-width: 1536px) 40vw, (min-width: 1024px) 40vw, 100vw"
        className="h-zoom object-cover object-[50%_8%]"
      />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(14,8,4,0.72)_0%,rgba(14,8,4,0.18)_38%,transparent_60%)]" />
      <div className="h-portrait-wash pointer-events-none absolute inset-y-0" aria-hidden="true" />

      {level && (
        <Link href="/doit/dashboard" className="h-photo-chip absolute left-4 top-4 z-10 py-1.5 pl-1.5 pr-3.5 text-xs" title="Уровень из «Привычек»">
          <span className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium text-white" style={{ background: 'var(--h-accent)' }}>
            {level.level}
          </span>
          Персонаж
        </Link>
      )}

      <div className="absolute inset-x-0 bottom-0 z-10 p-4 text-white">
        {level && (
          <div className="rounded-2xl bg-black/40 p-3 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span>Уровень {level.level} · {level.title}</span>
              <span>{level.currentXP} XP</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/25" role="progressbar" aria-label="Прогресс уровня" aria-valuenow={Math.round(level.progress * 100)} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-white" style={{ width: `${level.progress * 100}%` }} />
            </div>
            <p className="mt-2 text-[11px] text-white/85">{level.ceilingXP === null ? 'Максимальный уровень' : `До следующего уровня ${level.ceilingXP - level.currentXP} XP`}</p>
          </div>
        )}
      </div>
    </section>
  );
}
