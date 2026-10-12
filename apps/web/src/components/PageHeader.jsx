'use client';

import { Plus } from 'lucide-react';
import { BUTTON, BUTTON_SIZE } from '@/components/ui/styles';

/** Заголовок страницы раздела: название, необязательное пояснение и главная кнопка «Добавить». */
export default function PageHeader({ title, subtitle, onAdd }) {
  return (
    <div className="flex items-center justify-between gap-4 pb-5 pt-1">
      <div className="min-w-0">
        <h1 className="min-w-0 truncate text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">{subtitle}</p>}
      </div>
      <button type="button" onClick={onAdd} className={`${BUTTON.primary} ${BUTTON_SIZE.md} shrink-0`}>
        <Plus size={16} />
        <span className="hidden sm:inline">Добавить</span>
      </button>
    </div>
  );
}
