"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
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
  const isVaultera = pathname.startsWith("/vaultera");

  return (
    <div className="sticky top-0 z-20 px-5 pt-4 sm:px-8 lg:px-10 2xl:px-12">
      {isVaultera && (
        <nav
          aria-label="Разделы впечатлений"
          className="grid grid-cols-3 gap-1 rounded-[1.35rem] border border-[var(--h-border)] bg-[var(--h-chip)] p-1.5 sm:hidden"
        >
          {tabs.map((tab) => {
            const selected = isTabActive(pathname, tab.href);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                prefetch
                aria-current={selected ? "page" : undefined}
                className={`flex min-w-0 items-center justify-center gap-1 rounded-2xl px-1.5 py-2.5 text-[11px] font-medium transition-colors active:scale-[0.98] ${
                  selected
                    ? "bg-[var(--h-pill-bg)] text-[var(--h-pill-text)] shadow-sm"
                    : "text-[var(--h-sub)]"
                }`}
              >
                <Icon size={14} strokeWidth={1.9} className="shrink-0" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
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
        className={isVaultera ? "hidden sm:block" : ""}
      />
    </div>
  );
}
