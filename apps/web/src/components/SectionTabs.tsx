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
        // до пяти пунктов на телефоне делят всю ширину: иконка над подписью; длинные наборы (много областей) прокручиваются
        fitOnMobile={tabs.length <= 5}
        items={tabs.map((tab) => {
          const Icon = tab.icon;
          return {
            key: tab.href,
            href: tab.href,
            label: (
              <span className={`flex items-center ${tabs.length <= 5 ? "max-sm:flex-col max-sm:gap-0.5" : ""} sm:gap-2`}>
                <Icon size={18} strokeWidth={1.8} className={tabs.length <= 5 ? "sm:hidden" : "hidden"} />
                <span className={tabs.length <= 5 ? "max-sm:text-[9.5px] max-sm:tracking-tight" : ""}>{tab.label}</span>
              </span>
            ),
          };
        })}
        activeKey={active ? active.href : null}
      />
    </div>
  );
}
