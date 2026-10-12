'use client';

import { Plus } from 'lucide-react';
import PageHeader from '@/components/ui/PageHeader';
import { BUTTON, BUTTON_SIZE } from '@/components/ui/styles';

/** Заголовок страниц «Впечатлений»: общий заголовок и кнопка «Добавить». */
export default function VaulteraPageHeader({ title, subtitle, onAdd }) {
  return (
    <PageHeader title={title} subtitle={subtitle}>
      <button type="button" onClick={onAdd} className={`${BUTTON.primary} ${BUTTON_SIZE.md}`}>
        <Plus size={16} />
        <span className="hidden sm:inline">Добавить</span>
      </button>
    </PageHeader>
  );
}
