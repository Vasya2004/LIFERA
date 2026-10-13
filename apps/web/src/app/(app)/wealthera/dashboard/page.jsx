'use client';

import Link from 'next/link';
import { ArrowRightLeft, Coins, DollarSign, Euro, Wallet } from 'lucide-react';
import { useAccounts, useHoldings, useAllMovements } from '@/hooks/useWealthera';
import { AreaChart, GlassPanel } from '@/components/home/HomeWidgets';
import { cumulativeSeries, currencyTotals, formatMoney, formatSigned, movementsByCurrency } from '@/lib/capital';

const CURRENCY_ICON = { RUB: Wallet, USD: DollarSign, EUR: Euro };

function formatDate(dateStr) {
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' }).format(new Date(dateStr));
}

export default function WealtheraDashboardPage() {
  const { data: accountsData, isLoading: accountsLoading } = useAccounts();
  const { data: holdingsData, isLoading: holdingsLoading } = useHoldings();
  const { data: movementsData } = useAllMovements();

  const accounts = accountsData ?? [];
  const holdings = holdingsData ?? [];
  const movements = movementsData ?? [];

  const currencyRows = currencyTotals(accounts, holdings);
  const byCurrency = movementsByCurrency(movements, accounts);
  const isLoading = accountsLoading || holdingsLoading;
  const accountById = new Map(accounts.map((a) => [a.id, a]));
  const recent = [...movements].sort((a, b) => String(b.occurred_at).localeCompare(String(a.occurred_at))).slice(0, 5);

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">Капитал</h1>
        <p className="h-sub mt-1 text-sm">Счета и портфель в одном месте</p>
      </header>

      {isLoading ? (
        <p className="h-sub text-sm">Загрузка…</p>
      ) : currencyRows.length === 0 ? (
        <div className="h-glass p-6 text-sm">
          <p className="h-sub">
            Пока нет данных. Добавьте{' '}
            <Link href="/wealthera/accounts" className="text-[var(--h-text)] underline underline-offset-4">
              счёт
            </Link>{' '}
            или{' '}
            <Link href="/wealthera/portfolio" className="text-[var(--h-text)] underline underline-offset-4">
              актив
            </Link>
            .
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr))]">
            {currencyRows.map((row, index) => {
              const series = cumulativeSeries(byCurrency.get(row.currency) ?? []);
              const cashShare = row.total > 0 ? Math.max((row.cash / row.total) * 100, 0) : 100;
              return (
                <GlassPanel key={row.currency} icon={CURRENCY_ICON[row.currency] ?? Coins} title={`Капитал в ${row.currency}`} period={row.currency} delay={index * 60}>
                  <p className="text-[30px] font-light leading-none">{formatMoney(row.total, row.currency)}</p>
                  <div className="mt-4 flex h-2 gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Доля счетов и портфеля">
                    <span className="rounded-full" style={{ width: `${cashShare}%`, background: 'linear-gradient(90deg, var(--h-accent-2), var(--h-accent))' }} />
                    {row.portfolio > 0 && <span className="flex-1 rounded-full bg-[var(--h-line)]" />}
                  </div>
                  <div className="h-sub mt-1.5 flex justify-between text-xs">
                    <span>Счета {formatMoney(row.cash, row.currency)}</span>
                    <span>Портфель {formatMoney(row.portfolio, row.currency)}</span>
                  </div>
                  {series.length > 1 && (
                    <div className="mt-2">
                      <AreaChart values={series} />
                      <p className="h-sub mt-1 text-[11px]">накопленные пополнения и снятия</p>
                    </div>
                  )}
                </GlassPanel>
              );
            })}
          </div>

          <GlassPanel icon={ArrowRightLeft} title="Последние движения" delay={120}>
            {recent.length === 0 ? (
              <p className="h-sub text-sm">Движений пока нет.</p>
            ) : (
              <ul>
                {recent.map((m) => {
                  const account = accountById.get(m.account_id);
                  const deposit = m.type === 'deposit';
                  return (
                    <li key={m.id} className="flex items-center justify-between gap-3 border-t border-[var(--h-border)] py-2.5 text-sm first:border-t-0">
                      <span className="min-w-0 truncate">
                        {deposit ? 'Пополнение' : 'Снятие'}
                        {m.note ? <span className="h-sub"> — {m.note}</span> : null}
                        <span className="h-sub block text-xs">
                          {account?.name ?? 'Счёт'} · {formatDate(m.occurred_at)}
                        </span>
                      </span>
                      <span className={`shrink-0 font-medium ${deposit ? 'text-[var(--h-ok)]' : 'text-[var(--h-danger)]'}`}>
                        {formatSigned(deposit ? m.amount : -m.amount, account?.currency ?? 'RUB')}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </GlassPanel>
        </div>
      )}
    </div>
  );
}
