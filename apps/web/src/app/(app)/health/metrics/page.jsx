'use client';

import Link from 'next/link';
import { ArrowLeft, HeartPulse } from 'lucide-react';
import { AreaChart, Empty, GlassPanel } from '@/components/home/HomeWidgets';
import { useAppleHealthSync } from '@/hooks/useAppleHealthSync';
import { useArchiveList } from '@/hooks/useEntries';
import { daysAgoISO, todayISO } from '@/lib/doit-dates';
import { listAppleMetricsSince } from '@/lib/apple-health-api';
import { APPLE_METRICS, GROUPS, formatMetric, summarizeMetric } from '@/lib/apple-health';
import { BUTTON, BUTTON_SIZE } from '@/components/ui/styles';

const WINDOW_DAYS = 60;

function dayLabel(iso) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');
}

export default function AllMetricsPage() {
  const query = useArchiveList('health:apple', () => listAppleMetricsSince(daysAgoISO(WINDOW_DAYS)));
  const [sync, runSync] = useAppleHealthSync();
  const rows = query.data ?? [];
  const today = todayISO();

  const byMetric = new Map();
  for (const row of rows) {
    if (!byMetric.has(row.metric)) byMetric.set(row.metric, []);
    byMetric.get(row.metric).push({ day: row.day, value: row.value });
  }
  const summaries = APPLE_METRICS.filter((def) => byMetric.has(def.key)).map((def) => summarizeMetric(def, byMetric.get(def.key), today));

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">Все показатели</h1>
          <p className="h-sub mt-1 text-sm">Всё, что приходит из Apple Здоровья: {summaries.length} показателей за {WINDOW_DAYS} дней</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {sync.native && (
            <button type="button" onClick={() => runSync()} disabled={sync.status === 'syncing'} className={`${BUTTON.primary} ${BUTTON_SIZE.sm}`}>
              {sync.status === 'syncing' ? 'Синхронизирую…' : 'Синхронизировать'}
            </button>
          )}
          <Link href="/health" className="h-chip gap-1.5 px-4 py-2 text-sm font-medium">
            <ArrowLeft size={15} />
            Здоровье
          </Link>
        </div>
      </header>

      {query.isLoading ? (
        <p className="h-sub text-sm">Загрузка…</p>
      ) : summaries.length === 0 ? (
        <div className="h-glass flex flex-col items-center p-8 text-center">
          <span className="h-tile mb-3">
            <HeartPulse size={20} strokeWidth={1.8} />
          </span>
          <p className="h-sub max-w-md text-sm">Данных из Apple Здоровья пока нет. Откройте LIFERA на iPhone, зайдите в «Настройки» и нажмите «Подключить и загрузить год».</p>
        </div>
      ) : (
        <div className="space-y-6">
          {GROUPS.map((group) => {
            const items = summaries.filter((s) => s.def.group === group.key);
            if (items.length === 0) return null;
            return (
              <section key={group.key}>
                <h2 className="mb-3 px-1 text-lg font-medium">{group.label}</h2>
                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-4">
                  {items.map((s, index) => (
                    <Link key={s.def.key} href={`/health/metrics/${s.def.key}`} className="block transition-transform active:scale-[0.99]">
                    <GlassPanel icon={HeartPulse} title={s.def.label} period={s.latest ? dayLabel(s.latest.day) : undefined} delay={Math.min(index, 8) * 40}>
                      {s.latest ? (
                        <>
                          <p className="text-[28px] font-light leading-none">
                            {formatMetric(s.def, s.latest.value)}
                            {s.def.unit && <span className="h-sub ml-1.5 text-xs">{s.def.unit}</span>}
                          </p>
                          <p className="h-sub mt-1 text-xs">{s.average30 != null ? `в среднем ${formatMetric(s.def, s.average30)} за 30 дней` : ''}</p>
                          <AreaChart values={s.series} />
                        </>
                      ) : (
                        <Empty />
                      )}
                    </GlassPanel>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
