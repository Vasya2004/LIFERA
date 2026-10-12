'use client';

import { Plus } from 'lucide-react';

export default function PageHeader({ title, subtitle, onAdd }) {
  return (
    <div className="flex items-end justify-between gap-4 py-4 sm:py-6">
      <div className="min-w-0">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">Коллекция</p>
        <h1 className="min-w-0 truncate font-bebas text-4xl tracking-[0.025em] sm:text-5xl md:text-6xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{subtitle}</p>}
      </div>
      <button
        type="button"
        onClick={onAdd}
        className="flex shrink-0 items-center gap-2 rounded-2xl bg-primary px-3.5 py-3 font-inter text-sm font-semibold text-primary-foreground shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:px-5"
      >
        <Plus size={16} />
        <span className="hidden sm:inline">Добавить</span>
      </button>
    </div>
  );
}
