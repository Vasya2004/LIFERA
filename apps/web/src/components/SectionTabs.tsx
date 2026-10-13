"use client";

import { usePathname } from "next/navigation";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import { isTabActive, tabsForPath, type LifeAreaLink } from "@/lib/nav-items";

/**
 * Вкладки подразделов внутри карточки страницы. Показываются только там, где у раздела есть подразделы:
 * у остальных разделов ничего не рисуется, и содержимое начинается сразу с верха карточки.
 */
export default function SectionTabs({ lifeAreas }: { lifeAreas?: LifeAreaLink[] }) {
  const pathname = usePathname();
  const tabs = tabsForPath(pathname, lifeAreas);
  if (tabs.length === 0) return null;

  const active = tabs.find((tab) => isTabActive(pathname, tab.href));

  return (
    <div className="sticky top-0 z-20 px-5 pt-4 sm:px-8 lg:px-10 2xl:px-12">
      <SegmentedTabs
        ariaLabel="Страницы раздела"
        items={tabs.map((tab) => ({ key: tab.href, label: tab.label, href: tab.href }))}
        activeKey={active ? active.href : null}
      />
    </div>
  );
}
