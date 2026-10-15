"use client";

import type { ReactNode } from "react";
import { useHomeTheme } from "@/hooks/useHomeTheme";
import CommandPalette from "@/components/CommandPalette";
import AppleHealthBridge from "@/components/AppleHealthBridge";
import "@/styles/glass.css";

/**
 * Каркас приложения: меню слева и область страницы.
 * Два слоя на всех страницах: нижний это фон (картинка, градиент) на всё окно со стеклянными карточками,
 * верхний это меню слева. Отдельной белой карточки страницы нет.
 */
export default function AppShell({
  sidebar,
  tabs,
  mobile,
  children,
}: {
  sidebar: ReactNode;
  tabs: ReactNode;
  mobile: ReactNode;
  children: ReactNode;
}) {
  const [theme] = useHomeTheme();

  return (
    <div className="glass-root flex h-dvh gap-2.5 overflow-hidden md:p-2.5" data-theme={theme}>
      <div className="relative z-10 hidden h-full md:flex">{sidebar}</div>
      <main className="relative z-10 min-w-0 flex-1 overflow-y-auto overflow-x-hidden pb-[calc(5.75rem+env(safe-area-inset-bottom)*0.45)] pt-[env(safe-area-inset-top)] md:pb-0 md:pt-0">
        {tabs}
        {children}
      </main>
      {mobile}
      <CommandPalette />
      <AppleHealthBridge />
    </div>
  );
}
