"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Home, LayoutGrid, LogOut, Plus, Settings, X } from "lucide-react";
import { signOut } from "@/app/(app)/areas/actions";
import { SECTIONS } from "@/components/Sidebar";
import { haptic } from "@/lib/native";
import { applyOrder, placeNewSection } from "@/lib/sidebar-order";

/** Разделы на панели; всё остальное раскрывается из той же панели кнопкой справа. */
const BAR_KEYS = ["doit", "health", "goals"];
const TAB_COUNT = BAR_KEYS.length + 2; // Главная, три раздела и «Ещё»

const TILE = "flex flex-col items-center gap-1.5 text-center text-[11px] leading-tight tracking-tight";
const ICON_BUBBLE = "flex h-14 w-14 items-center justify-center rounded-full bg-[var(--h-chip)] border border-[var(--h-border)] transition-transform active:scale-90";

/**
 * Навигация для телефона: один цельный стеклянный «остров» с пятью вкладками (Главная, три раздела и «Ещё»).
 * Подсветка активной вкладки не пропадает и появляется, а плавно переезжает на нажатую. Кнопка «Ещё» раскрывает остров вверх:
 * остальные разделы появляются в той же плашке, а подсветка переезжает на кнопку. На компьютере скрыта, там боковая панель.
 */
export default function MobileNav({ sectionOrder }: { sectionOrder?: unknown }) {
  const pathname = usePathname();
  // Остров раскрыт для той страницы, на которой его открыли: при переходе он закрывается сам
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const setOpen = (next: boolean) => setOpenAt(next ? pathname : null);

  const sections = placeNewSection(
    placeNewSection(applyOrder(SECTIONS, sectionOrder), sectionOrder, "journal", "wealthera"),
    sectionOrder,
    "wishlist",
    "vaultera",
  );
  const bar = BAR_KEYS.map((key) => sections.find((s) => s.key === key)).filter((s) => s !== undefined);
  const more = sections.filter((s) => !BAR_KEYS.includes(s.key));

  // Где стоит подсветка: 0 — Главная, 1–3 — разделы панели, 4 — «Ещё» (когда остров открыт или текущая страница живёт в «Ещё»)
  const barIndex = pathname === "/dashboard" ? 0 : bar.findIndex((s) => s.match(pathname)) + 1 || -1;
  const highlight = open || barIndex === -1 ? TAB_COUNT - 1 : barIndex;

  const tabClass = (index: number) =>
    `relative z-10 flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1.5 text-[10px] tracking-tight transition-colors duration-300 ${
      highlight === index ? "text-[var(--h-text)]" : "text-[var(--h-sub)]"
    }`;

  function tap() {
    haptic("light");
    setOpen(false);
  }

  function toggle() {
    haptic("light");
    setOpen(!open);
  }

  function quickAdd() {
    setOpen(false);
    window.dispatchEvent(new CustomEvent("lifera:quick-add", { detail: { quick: "menu" } }));
  }

  return (
    <div className="md:hidden">
      {/* Затемнение за островом: нажатие закрывает */}
      <div
        className={`fixed inset-0 z-40 bg-black/25 transition-opacity duration-300 ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />

      <div className="fixed inset-x-3 bottom-[calc(0.25rem+env(safe-area-inset-bottom)*0.45)] z-50">
        <div className="h-menu overflow-hidden rounded-[2rem]">
          {/* Раскрывающаяся часть: остальные разделы */}
          <div
            className="mob-more grid"
            data-open={open}
            style={{ gridTemplateRows: open ? "1fr" : "0fr" }}
            role="dialog"
            aria-label="Все разделы"
            aria-hidden={!open}
            inert={!open}
          >
            <div className="min-h-0 overflow-hidden">
              <ul className="grid grid-cols-3 gap-x-2 gap-y-4 px-4 pb-3 pt-5">
                {more.map((section, i) => {
                  const Icon = section.icon;
                  const active = section.match(pathname);
                  return (
                    <li key={section.key} className="mob-tile" style={{ ["--i" as string]: i }}>
                      <Link href={section.href} prefetch onClick={tap} className={TILE} aria-current={active ? "page" : undefined}>
                        <span className={ICON_BUBBLE} style={active ? { background: "var(--h-pill-bg)", color: "var(--h-pill-text)", borderColor: "transparent" } : undefined}>
                          <Icon size={22} strokeWidth={1.8} />
                        </span>
                        {section.label}
                      </Link>
                    </li>
                  );
                })}
                <li className="mob-tile" style={{ ["--i" as string]: more.length }}>
                  <Link href="/areas" onClick={tap} className={TILE}>
                    <span className={ICON_BUBBLE}>
                      <LayoutGrid size={22} strokeWidth={1.8} />
                    </span>
                    Области
                  </Link>
                </li>
                <li className="mob-tile" style={{ ["--i" as string]: more.length + 1 }}>
                  <button type="button" onClick={quickAdd} className={`${TILE} w-full`}>
                    <span className={ICON_BUBBLE}>
                      <Plus size={22} strokeWidth={1.8} />
                    </span>
                    Быстрая запись
                  </button>
                </li>
                <li className="mob-tile" style={{ ["--i" as string]: more.length + 2 }}>
                  <Link href="/settings" onClick={tap} className={TILE}>
                    <span className={ICON_BUBBLE}>
                      <Settings size={22} strokeWidth={1.8} />
                    </span>
                    Настройки
                  </Link>
                </li>
                <li className="mob-tile" style={{ ["--i" as string]: more.length + 3 }}>
                  <form action={signOut}>
                    <button type="submit" className={`${TILE} w-full text-[var(--h-sub)]`}>
                      <span className={ICON_BUBBLE}>
                        <LogOut size={22} strokeWidth={1.8} />
                      </span>
                      Выйти
                    </button>
                  </form>
                </li>
              </ul>
            </div>
          </div>

          {/* Ряд вкладок с переезжающей подсветкой */}
          <nav className="relative flex h-16 items-stretch p-1.5" aria-label="Основная навигация">
            <span
              className="mob-indicator pointer-events-none absolute bottom-1.5 left-1.5 top-1.5 rounded-full bg-[var(--h-text)]/10"
              style={{ width: `calc((100% - 0.75rem) / ${TAB_COUNT})`, transform: `translateX(${highlight * 100}%)` }}
              aria-hidden="true"
            />
            <Link href="/dashboard" prefetch onClick={tap} className={tabClass(0)} aria-current={pathname === "/dashboard" ? "page" : undefined}>
              <Home size={21} strokeWidth={1.8} className="shrink-0" />
              <span className="max-w-full truncate">Главная</span>
            </Link>
            {bar.map((section, i) => {
              const Icon = section.icon;
              return (
                <Link key={section.key} href={section.href} prefetch onClick={tap} className={tabClass(i + 1)} aria-current={section.match(pathname) ? "page" : undefined}>
                  <Icon size={21} strokeWidth={1.8} className="shrink-0" />
                  <span className="max-w-full truncate">{section.label}</span>
                </Link>
              );
            })}
            <button type="button" onClick={toggle} aria-expanded={open} className={tabClass(TAB_COUNT - 1)}>
              <span className="relative block h-[21px] w-[21px]">
                <LayoutGrid size={21} strokeWidth={1.8} className={`absolute inset-0 transition-all duration-300 ${open ? "rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100"}`} />
                <X size={21} strokeWidth={1.8} className={`absolute inset-0 transition-all duration-300 ${open ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0"}`} />
              </span>
              <span>{open ? "Закрыть" : "Ещё"}</span>
            </button>
          </nav>
        </div>
      </div>
    </div>
  );
}
