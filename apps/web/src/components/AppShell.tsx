"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useHomeTheme } from "@/hooks/useHomeTheme";
import { isHomePath } from "@/lib/page-layout";
import "@/components/home/home.css";

/**
 * Каркас приложения: меню слева и область страницы.
 * Обычные страницы: серая подложка, белая карточка страницы, меню рядом.
 * Главная: два слоя. Нижний слой это фон (картинка, градиент) на всё окно, поверх него меню и стеклянные карточки,
 * отдельной белой карточки страницы нет.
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
  const pathname = usePathname();
  const [theme] = useHomeTheme();
  const home = isHomePath(pathname);

  return (
    <div
      className={`flex h-dvh gap-2.5 overflow-hidden md:p-2.5 ${home ? "home-root" : "bg-[#e4e5e8]"}`}
      data-theme={home ? theme : undefined}
    >
      <div className="relative z-10 hidden h-full md:flex">{sidebar}</div>
      <main
        className={`relative z-10 min-w-0 flex-1 overflow-y-auto overflow-x-hidden pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0 ${
          home ? "" : "bg-white md:rounded-[1.75rem]"
        }`}
      >
        {tabs}
        {children}
      </main>
      {mobile}
    </div>
  );
}
