'use client';

import { pillClass } from '@/components/ui/styles';

/** Фильтры-таблетки внутри страницы: те же, что вкладки раздела. */
export default function FilterTabs({ items, activeKey, onChange }) {
  return (
    <div className="mb-6 flex max-w-full gap-1.5 overflow-x-auto scrollbar-none sm:flex-wrap sm:overflow-visible">
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          onClick={() => onChange(item.key)}
          aria-pressed={activeKey === item.key}
          className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-medium transition-colors ${pillClass(activeKey === item.key)}`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
