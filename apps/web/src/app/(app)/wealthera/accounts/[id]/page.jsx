'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { formatMoney, formatSigned } from '@/lib/capital';
import { useAccounts } from '@/hooks/useWealthera';
import { useMovements, useMovementMutations } from '@/hooks/useWealthera';
import WealtheraModal from '@/components/wealthera/WealtheraModal';

import { BUTTON, BUTTON_SIZE } from '@/components/ui/styles';
function formatDate(dateStr) {
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(dateStr),
  );
}

function MovementForm({ onSubmit, onCancel }) {
  const [type, setType] = useState('deposit');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [occurredAt, setOccurredAt] = useState(() => new Date().toISOString().slice(0, 10));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const value = Number(amount);
        if (!value || value <= 0) return;
        onSubmit({ type, amount: value, note: note.trim(), occurred_at: occurredAt });
      }}
      className="space-y-3"
    >
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setType('deposit')}
          className={`flex-1 rounded-lg border px-3 py-2 text-sm ${
            type === 'deposit' ? 'border-transparent bg-[var(--h-accent)] text-white' : ''
          }`}
        >
          Пополнение
        </button>
        <button
          type="button"
          onClick={() => setType('withdrawal')}
          className={`flex-1 rounded-lg border px-3 py-2 text-sm ${
            type === 'withdrawal' ? 'border-transparent bg-[var(--h-accent)] text-white' : ''
          }`}
        >
          Снятие
        </button>
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Сумма</label>
        <input
          type="number"
          step="0.01"
          min="0"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
          className="w-full rounded-lg border px-3 py-2"
        />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Дата</label>
        <input
          type="date"
          value={occurredAt}
          onChange={(e) => setOccurredAt(e.target.value)}
          className="w-full rounded-lg border px-3 py-2"
        />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Заметка</label>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Необязательно"
          className="w-full rounded-lg border px-3 py-2"
        />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onCancel} className="rounded-lg px-3 py-2 text-sm">
          Отмена
        </button>
        <button type="submit" className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}>
          Сохранить
        </button>
      </div>
    </form>
  );
}

export default function AccountMovementsPage({ params }) {
  const { id } = use(params);
  const { data: accounts } = useAccounts();
  const account = (accounts ?? []).find((a) => a.id === id);

  const { data, isLoading, refetch, setData } = useMovements(id);
  const { create, remove } = useMovementMutations();
  const movements = data ?? [];

  const [formOpen, setFormOpen] = useState(false);

  function handleCreate(payload) {
    create.mutate(
      { ...payload, account_id: id },
      {
        onSuccess: () => {
          setFormOpen(false);
          refetch();
        },
      },
    );
  }

  function handleDelete(movementId) {
    setData((old) => (old ?? []).filter((m) => m.id !== movementId));
    remove.mutate(movementId, { onError: () => refetch() });
  }

  return (
    <div>
      <Link href="/wealthera/accounts" className="h-sub mb-4 inline-flex items-center gap-1.5 text-sm transition-colors hover:text-[var(--h-text)]">
        <ArrowLeft size={15} />
        Все счета
      </Link>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">{account?.name ?? 'Счёт'}</h1>
          {account && (
            <p className="h-sub mt-1 text-sm">
              Текущий баланс: <span className="text-[var(--h-text)]">{formatMoney(account.balance, account.currency)}</span>
            </p>
          )}
        </div>
        <button type="button" onClick={() => setFormOpen(true)} className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}>
          <Plus size={16} /> Движение
        </button>
      </header>

      {isLoading ? (
        <p className="h-sub text-sm">Загрузка…</p>
      ) : movements.length === 0 ? (
        <div className="h-glass p-6">
          <p className="h-sub text-sm">Движений пока нет.</p>
        </div>
      ) : (
        <ul className="h-glass h-rise px-4 py-1">
          {movements.map((m) => {
            const deposit = m.type === 'deposit';
            return (
              <li key={m.id} className="group flex items-center justify-between gap-3 border-t border-[var(--h-border)] py-3 first:border-t-0">
                <div className="min-w-0">
                  <p className="text-sm">
                    {deposit ? 'Пополнение' : 'Снятие'}
                    {m.note ? <span className="h-sub"> — {m.note}</span> : null}
                  </p>
                  <p className="h-sub text-xs">{formatDate(m.occurred_at)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`font-medium ${deposit ? 'text-[var(--h-ok)]' : 'text-[var(--h-danger)]'}`}>
                    {formatSigned(deposit ? m.amount : -m.amount, account?.currency)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(m.id)}
                    className="h-sub opacity-0 transition-opacity hover:text-[var(--h-danger)] focus:opacity-100 group-hover:opacity-100"
                    aria-label="Удалить движение"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <WealtheraModal open={formOpen} onClose={() => setFormOpen(false)} title="Новое движение">
        <MovementForm onSubmit={handleCreate} onCancel={() => setFormOpen(false)} />
      </WealtheraModal>
    </div>
  );
}
