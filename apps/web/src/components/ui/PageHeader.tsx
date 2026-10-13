import type { ReactNode } from "react";

/** Заголовок страницы: название слева, действия справа, ниже всегда 24 px до содержимого. */
export default function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Кнопки действий справа. */
  children?: ReactNode;
}) {
  return (
    <div className="mb-6 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="break-words text-[28px] font-medium leading-tight tracking-tight sm:truncate sm:text-[32px]">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--h-sub)]">{subtitle}</p>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  );
}
