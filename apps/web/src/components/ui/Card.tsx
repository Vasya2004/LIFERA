import type { HTMLAttributes } from "react";

export function Card({
  children,
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      className={`rounded-3xl border border-border bg-surface shadow-[0_8px_30px_rgba(24,24,27,0.04)] ${className}`}
    >
      {children}
    </div>
  );
}
