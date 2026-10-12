'use client';

export default function FilterTabs({ items, activeKey, onChange }) {
  return (
    <div className="mb-6 flex w-fit max-w-full gap-1 overflow-x-auto rounded-2xl border border-border bg-card/70 p-1.5 shadow-sm scrollbar-none sm:flex-wrap sm:overflow-visible">
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          onClick={() => onChange(item.key)}
          className={`shrink-0 rounded-xl px-3.5 py-2 font-inter text-sm font-medium transition-all ${
            activeKey === item.key
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
