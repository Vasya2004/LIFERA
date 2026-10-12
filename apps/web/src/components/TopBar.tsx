"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Settings } from "lucide-react";
import { isTabActive, tabsForPath, type LifeAreaLink } from "@/lib/nav-items";

/** Верхняя панель страницы (только на компьютере): вкладки раздела таблетками, настройки и профиль. */
export default function TopBar({
  userName,
  userEmail,
  lifeAreas,
}: {
  userName?: string | null;
  userEmail?: string | null;
  lifeAreas?: LifeAreaLink[];
}) {
  const pathname = usePathname();
  const tabs = tabsForPath(pathname, lifeAreas);
  const initial = (userName?.trim().charAt(0) || "?").toUpperCase();

  return (
    <header className="flex items-center gap-2">
      <nav aria-label="Страницы раздела" className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        {tabs.map((tab) => {
          const active = isTabActive(pathname, tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`rounded-full px-4 py-2 text-[13px] font-medium transition-colors ${
                active ? "text-white" : "bg-black/[0.07] text-neutral-600 hover:bg-black/[0.12] hover:text-neutral-950"
              }`}
              style={active ? { background: "var(--nav-accent, #1f5bff)" } : undefined}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      <Link
        href="/settings"
        title="Настройки"
        aria-label="Настройки"
        className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
          pathname.startsWith("/settings") ? "bg-neutral-950 text-white" : "bg-black/[0.07] text-neutral-700 hover:bg-black/[0.12]"
        }`}
      >
        <Settings size={17} />
      </Link>

      <Link href="/settings" className="flex items-center gap-2.5 rounded-full py-0.5 pl-0.5 pr-3 transition-colors hover:bg-black/[0.05]">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-950 text-sm font-medium text-white" aria-hidden="true">
          {initial}
        </span>
        <span className="hidden min-w-0 leading-tight lg:block">
          <span className="block max-w-[10rem] truncate text-[13px] font-medium text-neutral-950">{userName || "Профиль"}</span>
          {userEmail && <span className="block max-w-[10rem] truncate text-[11px] text-neutral-500">{userEmail}</span>}
        </span>
      </Link>
    </header>
  );
}
