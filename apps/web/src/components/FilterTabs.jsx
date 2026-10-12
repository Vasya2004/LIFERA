'use client';

import SegmentedTabs from '@/components/ui/SegmentedTabs';

/** Фильтры внутри страницы: та же капсула, что у вкладок раздела. */
export default function FilterTabs({ items, activeKey, onChange }) {
  return (
    <SegmentedTabs
      className="mb-6"
      items={items.map((item) => ({ key: item.key, label: item.label }))}
      activeKey={activeKey}
      onChange={onChange}
    />
  );
}
