import type { CSSProperties, ReactNode } from "react";

export function Card({
  children,
  className = "",
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      style={style}
      className={`rounded-2xl border border-border bg-surface shadow-sm shadow-black/[0.02] ${className}`}
    >
      {children}
    </div>
  );
}
