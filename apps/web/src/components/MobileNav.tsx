"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Ellipsis, Home, LayoutGrid, LogOut, Settings } from "lucide-react";
import { signOut } from "@/app/(app)/areas/actions";
import { SECTIONS } from "@/components/Sidebar";
import { applyOrder, placeNewSection } from "@/lib/sidebar-order";

/** Блоки, которые всегда на нижней панели; остальные уходят в меню «Ещё». */
const BAR_KEYS = ["health", "goals", "skills"];

/** Навигация для телефона: нижняя панель и выдвижное меню. На компьютере скрыта, там обычная боковая панель. */
export default function MobileNav({ sectionOrder }: { sectionOrder?: unknown }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const sections = placeNewSection(
    placeNewSection(applyOrder(SECTIONS, sectionOrder), sectionOrder, "journal", "wealthera"),
    sectionOrder,
    "wishlist",
    "vaultera",
  );
  const bar = BAR_KEYS.map((key) => sections.find((s) => s.key === key)).filter((s) => s !== undefined);
  const more = sections.filter((s) => !BAR_KEYS.includes(s.key));
  const moreActive = more.some((s) => s.match(pathname)) || pathname.startsWith("/settings") || pathname.startsWith("/areas");

  const itemClass = (active: boolean) =>
    `flex min-w-0 flex-1 flex-col items-center gap-0.5 px-1 py-2 text-[10px] tracking-tight transition-colors ${
      active ? "text-[var(--h-text)]" : "text-[var(--h-sub)]"
    }`;

  return (
    <>
      <nav
        className="fixed inset-x-0 bottom-0 z-40 flex h-modal rounded-none border-x-0 border-b-0 pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="Основная навигация"
      >
        <Link href="/dashboard" className={itemClass(pathname === "/dashboard")}>
          <Home size={22} className="shrink-0" />
          <span className="max-w-full truncate">Главная</span>
        </Link>
        {bar.map((section) => {
          const Icon = section.icon;
          return (
            <Link key={section.key} href={section.href} className={itemClass(section.match(pathname))}>
              <Icon size={22} className="shrink-0" />
              <span className="max-w-full truncate">{section.label}</span>
            </Link>
          );
        })}
        <button type="button" onClick={() => setOpen(true)} className={itemClass(moreActive)}>
          <Ellipsis size={22} className="shrink-0" />
          <span>ЕЩЁ</span>
        </button>
      </nav>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50 md:hidden" onClick={() => setOpen(false)}>
          <div
            className="w-full h-modal rounded-b-none rounded-t-3xl p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-label="Все разделы"
          >
            <ul className="grid grid-cols-3 gap-2">
              {more.map((section) => {
                const Icon = section.icon;
                return (
                  <li key={section.key}>
                    <Link
                      href={section.href}
                      onClick={() => setOpen(false)}
                      className="flex h-20 flex-col items-center justify-center gap-1.5 rounded-xl bg-[var(--h-chip)] text-[11px] tracking-tight"
                    >
                      <Icon size={22} />
                      {section.label}
                    </Link>
                  </li>
                );
              })}
              <li>
                <Link
                  href="/areas"
                  onClick={() => setOpen(false)}
                  className="flex h-20 flex-col items-center justify-center gap-1.5 rounded-xl bg-[var(--h-chip)] text-[11px] tracking-tight"
                >
                  <LayoutGrid size={22} />
                  ОБЛАСТИ
                </Link>
              </li>
              <li>
                <Link
                  href="/settings"
                  onClick={() => setOpen(false)}
                  className="flex h-20 flex-col items-center justify-center gap-1.5 rounded-xl bg-[var(--h-chip)] text-[11px] tracking-tight"
                >
                  <Settings size={22} />
                  НАСТРОЙКИ
                </Link>
              </li>
              <li>
                <form action={signOut}>
                  <button
                    type="submit"
                    className="flex h-20 w-full flex-col items-center justify-center gap-1.5 rounded-xl bg-[var(--h-chip)] text-[11px] tracking-tight text-[var(--h-sub)]"
                  >
                    <LogOut size={22} />
                    ВЫЙТИ
                  </button>
                </form>
              </li>
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
