"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useHomeTheme } from "@/hooks/useHomeTheme";
import CommandPalette from "@/components/CommandPalette";
import AppleHealthBridge from "@/components/AppleHealthBridge";
import WarmCache from "@/components/WarmCache";
import OfflineStatus from "@/components/offline/OfflineStatus";
import LocalSavedToast from "@/components/offline/LocalSavedToast";
import OfflineReadOnlyNotice from "@/components/offline/OfflineReadOnlyNotice";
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

  // Длинные «въезды» плиток играют при открытии приложения; при переходах между страницами анимации короткие, чтобы переключение ощущалось мгновенным
  const pathname = usePathname();
  const [firstPath, setFirstPath] = useState(pathname);
  const [navigated, setNavigated] = useState(false);
  if (firstPath !== pathname) {
    setFirstPath(pathname);
    setNavigated(true);
  }

  return (
    <div className="glass-root flex h-dvh gap-2.5 overflow-hidden md:p-2.5" data-theme={theme} data-nav={navigated ? "fast" : "initial"}>
      <div className="relative z-10 hidden h-full md:flex">{sidebar}</div>
      <main className="relative z-10 min-w-0 flex-1 overflow-y-auto overflow-x-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-[calc(5.75rem+env(safe-area-inset-bottom)*0.45)] pt-[env(safe-area-inset-top)] md:pb-0 md:pt-0">
        <OfflineReadOnlyNotice />
        {tabs}
        {children}
      </main>
      {mobile}
      <CommandPalette />
      <AppleHealthBridge />
      <WarmCache />
      <OfflineStatus />
      <LocalSavedToast />
    </div>
  );
}
