'use client';

import { Plus } from 'lucide-react';
import { BUTTON, BUTTON_SIZE } from '@/components/ui/styles';

/** Заголовок страниц «Впечатлений»: название, подпись со сводкой и кнопка «Добавить». */
export default function VaulteraPageHeader({ title, subtitle, onAdd }) {
  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">{title}</h1>
        {subtitle && <p className="h-sub mt-1 text-sm">{subtitle}</p>}
      </div>
      <button type="button" onClick={onAdd} className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}>
        <Plus size={16} />
        <span className="hidden sm:inline">Добавить</span>
      </button>
    </header>
  );
}
