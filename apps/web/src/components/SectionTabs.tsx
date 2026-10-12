"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isTabActive, tabsForPath, type LifeAreaLink } from "@/lib/nav-items";

/**
 * Вкладки подразделов внутри карточки страницы. Показываются только там, где у раздела есть подразделы:
 * у остальных разделов ничего не рисуется, и содержимое начинается сразу с верха карточки.
 */
export default function SectionTabs({ lifeAreas }: { lifeAreas?: LifeAreaLink[] }) {
  const pathname = usePathname();
  const tabs = tabsForPath(pathname, lifeAreas);
  if (tabs.length === 0) return null;

  return (
    <nav
      aria-label="Страницы раздела"
      className="sticky top-0 z-20 flex gap-1.5 overflow-x-auto bg-white px-5 pb-4 pt-4 sm:px-8 [scrollbar-width:none]"
    >
      {tabs.map((tab) => {
        const active = isTabActive(pathname, tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-medium transition-colors ${
              active ? "bg-neutral-950 text-white" : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200 hover:text-neutral-950"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
