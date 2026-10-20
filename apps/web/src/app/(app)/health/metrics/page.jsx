'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, HeartPulse, Search } from 'lucide-react';
import { AreaChart, Empty, GlassPanel } from '@/components/home/HomeWidgets';
import { useAppleHealthSync } from '@/hooks/useAppleHealthSync';
import { useHealthMetricsLong } from '@/hooks/useHealth';
import { todayISO } from '@/lib/doit-dates';
import { APPLE_METRICS, GROUPS, formatMetric, summarizeMetric } from '@/lib/apple-health';
import { METRICS } from '@/lib/health-catalog';
import { BUTTON, BUTTON_SIZE, INPUT_CLASS } from '@/components/ui/styles';

const MANUAL_DEFS = METRICS.filter((item) => !APPLE_METRICS.some((apple) => apple.key === item.key)).map((item) => ({ ...item, group: 'vitals', decimals: Number(item.step) < 1 ? 1 : 0 }));
const DEFINITIONS = [...APPLE_METRICS, ...MANUAL_DEFS];

function dayLabel(iso) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');
}

export default function AllMetricsPage() {
  const query = useHealthMetricsLong();
  const [sync, runSync] = useAppleHealthSync();
  const [search, setSearch] = useState('');
  const [source, setSource] = useState('all');
  const [group, setGroup] = useState('all');
  const rows = useMemo(() => query.data ?? [], [query.data]);
  const today = todayISO();

  const summaries = useMemo(() => {
    const selected = source === 'all' ? rows : rows.filter((row) => source === 'apple' ? row.source === 'apple_health' : row.source !== 'apple_health');
    const byMetric = new Map();
    for (const row of selected) {
      if (!byMetric.has(row.metric)) byMetric.set(row.metric, []);
      byMetric.get(row.metric).push({ day: row.day, value: row.value, source: row.source });
    }
    return DEFINITIONS.filter((def) => byMetric.has(def.key)).map((def) => ({ ...summarizeMetric(def, byMetric.get(def.key), today), sources: [...new Set(byMetric.get(def.key).map((item) => item.source))] }));
  }, [rows, source, today]);

  const needle = search.trim().toLowerCase();
  const visible = summaries.filter((item) => (group === 'all' || item.def.group === group) && item.def.label.toLowerCase().includes(needle));

  return <div className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">Все показатели</h1><p className="h-sub mt-1 text-sm">Apple Health и ручные записи · {visible.length} показателей за 90 дней</p></div><div className="flex gap-2">{sync.native && <button type="button" onClick={() => runSync()} disabled={sync.status === 'syncing'} className={`${BUTTON.primary} ${BUTTON_SIZE.sm}`}>{sync.status === 'syncing' ? 'Синхронизирую…' : 'Синхронизировать'}</button>}<Link href="/health" className="h-chip px-4 py-2 text-sm font-medium"><ArrowLeft size={15} /> Здоровье</Link></div></header>

    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]"><label className="relative"><Search className="h-sub absolute left-3 top-1/2 -translate-y-1/2" size={16} /><input className={`${INPUT_CLASS} pl-9`} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Найти показатель" /></label><select className={INPUT_CLASS} value={group} onChange={(event) => setGroup(event.target.value)}><option value="all">Все категории</option>{GROUPS.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}</select><select className={INPUT_CLASS} value={source} onChange={(event) => setSource(event.target.value)}><option value="all">Все источники</option><option value="apple">Apple Health</option><option value="manual">Ручные</option></select></div>

    {query.isLoading ? <div className="grid grid-cols-2 gap-3 lg:grid-cols-3" aria-busy="true">{Array.from({ length: 6 }, (_, index) => <div key={index} className="home-skeleton-shimmer h-44 rounded-[1.35rem]" />)}</div> : query.isError ? <Empty>Не удалось обновить показатели. Показанные ранее данные останутся в локальном кеше.</Empty> : visible.length === 0 ? <div className="h-glass flex flex-col items-center p-8 text-center"><span className="h-tile mb-3"><HeartPulse size={20} /></span><p className="h-sub max-w-md text-sm">По выбранным фильтрам данных нет. Пустые дни не заменяются нулями.</p></div> : <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-4">{visible.map((item, index) => <Link key={item.def.key} href={`/health/metrics/${item.def.key}`}><GlassPanel className="h-full min-h-44" icon={HeartPulse} title={item.def.label} period={item.latest ? dayLabel(item.latest.day) : undefined} delay={Math.min(index, 8) * 35}>{item.latest ? <><p className="text-[28px] font-light leading-none">{formatMetric(item.def, item.latest.value)}{item.def.unit && <span className="h-sub ml-1.5 text-xs">{item.def.unit}</span>}</p><p className="h-sub mt-1 text-[11px]">{item.sources.includes('apple_health') ? 'Apple Health' : 'Ручная запись'}{item.average30 != null ? ` · среднее ${formatMetric(item.def, item.average30)}` : ''}</p><AreaChart values={item.series} /></> : <Empty>нет данных</Empty>}</GlassPanel></Link>)}</div>}
  </div>;
}
