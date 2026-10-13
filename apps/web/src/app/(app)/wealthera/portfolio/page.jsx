'use client';

import { useState } from 'react';
import { Briefcase, Pencil, Plus, Trash2, TrendingUp } from 'lucide-react';
import { GlassPanel } from '@/components/home/HomeWidgets';
import { formatMoney, formatSigned, holdingMetrics, portfolioSummary } from '@/lib/capital';
import { useHoldings, useHoldingMutations } from '@/hooks/useWealthera';
import WealtheraModal from '@/components/wealthera/WealtheraModal';

import { BUTTON, BUTTON_SIZE } from '@/components/ui/styles';
const ASSET_TYPES = [
  { value: 'stock', label: 'Акция' },
  { value: 'crypto', label: 'Крипта' },
  { value: 'other', label: 'Другое' },
];

const CURRENCIES = ['RUB', 'USD', 'EUR'];

function assetTypeLabel(type) {
  return ASSET_TYPES.find((t) => t.value === type)?.label ?? type;
}

function HoldingForm({ initial, onSubmit, onCancel, submitLabel }) {
  const [assetType, setAssetType] = useState(initial?.asset_type ?? 'stock');
  const [ticker, setTicker] = useState(initial?.ticker ?? '');
  const [name, setName] = useState(initial?.name ?? '');
  const [quantity, setQuantity] = useState(initial?.quantity ?? '');
  const [purchasePrice, setPurchasePrice] = useState(initial?.purchase_price ?? '');
  const [currentPrice, setCurrentPrice] = useState(initial?.current_price ?? '');
  const [currency, setCurrency] = useState(initial?.currency ?? 'USD');
  const [purchaseDate, setPurchaseDate] = useState(initial?.purchase_date ?? '');

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const qty = Number(quantity);
        const pPrice = Number(purchasePrice);
        const cPrice = Number(currentPrice);
        if (!ticker.trim() || !qty || qty <= 0) return;
        onSubmit({
          asset_type: assetType,
          ticker: ticker.trim().toUpperCase(),
          name: name.trim(),
          quantity: qty,
          purchase_price: pPrice || 0,
          current_price: cPrice || pPrice || 0,
          currency,
          purchase_date: purchaseDate || null,
        });
      }}
      className="space-y-3"
    >
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-sm font-medium">Тип актива</label>
          <select
            value={assetType}
            onChange={(e) => setAssetType(e.target.value)}
            className="w-full rounded-lg border px-3 py-2"
          >
            {ASSET_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Тикер</label>
          <input
            value={ticker}
            onChange={(e) => setTicker(e.target.value)}
            required
            placeholder="AAPL, BTC…"
            className="w-full rounded-lg border px-3 py-2"
          />
        </div>
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Название (необязательно)</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Apple Inc."
          className="w-full rounded-lg border px-3 py-2"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-sm font-medium">Количество</label>
          <input
            type="number"
            step="any"
            min="0"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            required
            className="w-full rounded-lg border px-3 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Валюта</label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="w-full rounded-lg border px-3 py-2"
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-sm font-medium">Цена покупки</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={purchasePrice}
            onChange={(e) => setPurchasePrice(e.target.value)}
            className="w-full rounded-lg border px-3 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Текущая цена</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={currentPrice}
            onChange={(e) => setCurrentPrice(e.target.value)}
            className="w-full rounded-lg border px-3 py-2"
          />
        </div>
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Дата покупки</label>
        <input
          type="date"
          value={purchaseDate ?? ''}
          onChange={(e) => setPurchaseDate(e.target.value)}
          className="w-full rounded-lg border px-3 py-2"
        />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onCancel} className="rounded-lg px-3 py-2 text-sm">
          Отмена
        </button>
        <button type="submit" className="rounded-lg bg-black px-4 py-2 text-sm text-white">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

export default function WealtheraPortfolioPage() {
  const { data, isLoading, refetch, setData } = useHoldings();
  const { save, remove } = useHoldingMutations();
  const holdings = data ?? [];

  const [formOpen, setFormOpen] = useState(false);
  const [editHolding, setEditHolding] = useState(null);

  function handleSave(payload) {
    save.mutate(
      { id: editHolding?.id, data: payload },
      {
        onSuccess: () => {
          setFormOpen(false);
          setEditHolding(null);
          refetch();
        },
      },
    );
  }

  function handleDelete(id) {
    setData((old) => (old ?? []).filter((h) => h.id !== id));
    remove.mutate(id, { onError: () => refetch() });
  }

  const summary = portfolioSummary(holdings);

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">Портфель</h1>
          {!isLoading && holdings.length > 0 && <p className="h-sub mt-1 text-sm">Активов: {holdings.length}</p>}
        </div>
        <button
          type="button"
          onClick={() => {
            setEditHolding(null);
            setFormOpen(true);
          }}
          className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}
        >
          <Plus size={16} />
          Добавить актив
        </button>
      </header>

      {isLoading ? (
        <p className="h-sub text-sm">Загрузка…</p>
      ) : holdings.length === 0 ? (
        <div className="h-glass p-6">
          <p className="h-sub text-sm">Пока нет активов. Добавьте купленные акции, крипту и подобное.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr))]">
            {summary.map((row) => (
              <GlassPanel key={`v-${row.currency}`} icon={Briefcase} title={`Стоимость, ${row.currency}`}>
                <p className="text-[24px] font-light leading-none">{formatMoney(row.value, row.currency)}</p>
              </GlassPanel>
            ))}
            {summary.map((row) => (
              <GlassPanel key={`p-${row.currency}`} icon={TrendingUp} title={`Результат, ${row.currency}`}>
                <p className={`text-[24px] font-light leading-none ${row.pnl >= 0 ? 'text-[var(--h-ok)]' : 'text-[var(--h-danger)]'}`}>
                  {formatSigned(row.pnl, row.currency)} <span className="h-sub text-xs">({row.pnl >= 0 ? '+' : ''}{row.pnlPct.toFixed(1)}%)</span>
                </p>
              </GlassPanel>
            ))}
          </div>

          <ul className="h-glass h-rise px-4 py-1">
            {holdings.map((h) => {
              const { value, pnl, pnlPct } = holdingMetrics(h);
              return (
                <li key={h.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[var(--h-border)] py-3.5 first:border-t-0">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{h.ticker}</span>
                      <span className="h-chip px-2.5 py-0.5 text-[11px] text-[var(--h-sub)]">{assetTypeLabel(h.asset_type)}</span>
                    </div>
                    <p className="h-sub mt-0.5 truncate text-xs">
                      {h.name || '—'} · {h.quantity} шт. по {formatMoney(h.purchase_price, h.currency)}
                    </p>
                  </div>
                  <div className="ml-auto text-right">
                    <p className="font-medium">{formatMoney(value, h.currency)}</p>
                    <p className={`text-xs ${pnl >= 0 ? 'text-[var(--h-ok)]' : 'text-[var(--h-danger)]'}`}>
                      {formatSigned(pnl, h.currency)} ({pnlPct >= 0 ? '+' : ''}
                      {pnlPct.toFixed(1)}%)
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditHolding(h);
                        setFormOpen(true);
                      }}
                      className={`${BUTTON.secondary} ${BUTTON_SIZE.sm}`}
                    >
                      <Pencil size={13} />
                      Обновить цену
                    </button>
                    <button type="button" onClick={() => handleDelete(h.id)} className={`${BUTTON.ghost} ${BUTTON_SIZE.sm} !text-[var(--h-danger)]`}>
                      <Trash2 size={13} />
                      Удалить
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <WealtheraModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditHolding(null);
        }}
        title={editHolding ? 'Изменить актив' : 'Новый актив'}
      >
        <HoldingForm
          initial={editHolding}
          submitLabel={editHolding ? 'Сохранить' : 'Добавить'}
          onSubmit={handleSave}
          onCancel={() => {
            setFormOpen(false);
            setEditHolding(null);
          }}
        />
      </WealtheraModal>
    </div>
  );
}
