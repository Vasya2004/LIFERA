"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Home, LayoutGrid, LogOut, Plus, Settings, X } from "lucide-react";
import { signOut } from "@/app/(app)/areas/actions";
import { SECTIONS } from "@/components/Sidebar";
import { haptic } from "@/lib/native";
import { applyOrder, placeNewSection } from "@/lib/sidebar-order";

/** Разделы на плавающей панели; всё остальное в «острове», который открывает круглая кнопка справа. */
const BAR_KEYS = ["doit", "health", "goals"];

const TILE = "flex flex-col items-center gap-1.5 text-center text-[11px] leading-tight tracking-tight";
const ICON_BUBBLE = "flex h-14 w-14 items-center justify-center rounded-full bg-[var(--h-chip)] border border-[var(--h-border)] transition-transform active:scale-90";

/**
 * Навигация для телефона. Внизу плавающая стеклянная панель с четырьмя страницами и отдельная круглая кнопка:
 * по нажатию над панелью выезжает «остров» со всеми остальными разделами, настройками и быстрой записью.
 * На компьютере скрыта, там боковая панель.
 */
export default function MobileNav({ sectionOrder }: { sectionOrder?: unknown }) {
  const pathname = usePathname();
  // Остров открыт для той страницы, на которой его открыли: при переходе он закрывается сам
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const setOpen = (value: boolean | ((current: boolean) => boolean)) => {
    const next = typeof value === "function" ? value(open) : value;
    setOpenAt(next ? pathname : null);
  };

  const sections = placeNewSection(
    placeNewSection(applyOrder(SECTIONS, sectionOrder), sectionOrder, "journal", "wealthera"),
    sectionOrder,
    "wishlist",
    "vaultera",
  );
  const bar = BAR_KEYS.map((key) => sections.find((s) => s.key === key)).filter((s) => s !== undefined);
  const more = sections.filter((s) => !BAR_KEYS.includes(s.key));

  const itemClass = (active: boolean) =>
    `relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1.5 text-[10px] tracking-tight transition-colors ${
      active ? "bg-[var(--h-text)]/10 text-[var(--h-text)]" : "text-[var(--h-sub)]"
    }`;

  function toggle() {
    haptic("light");
    setOpen((value) => !value);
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

      {/* Остров со всеми разделами */}
      <div
        className={`mob-island fixed inset-x-3 z-50 bottom-[calc(5.25rem+env(safe-area-inset-bottom)*0.45)] ${open ? "mob-island-open" : ""}`}
        role="dialog"
        aria-label="Все разделы"
        aria-hidden={!open}
        inert={!open}
      >
        <ul className="h-modal grid grid-cols-3 gap-x-2 gap-y-4 rounded-[28px] p-4">
          {more.map((section, i) => {
            const Icon = section.icon;
            const active = section.match(pathname);
            return (
              <li key={section.key} className="mob-tile" style={{ ["--i" as string]: i }}>
                <Link href={section.href} prefetch className={TILE} aria-current={active ? "page" : undefined}>
                  <span className={ICON_BUBBLE} style={active ? { background: "var(--h-pill-bg)", color: "var(--h-pill-text)", borderColor: "transparent" } : undefined}>
                    <Icon size={22} strokeWidth={1.8} />
                  </span>
                  {section.label}
                </Link>
              </li>
            );
          })}
          <li className="mob-tile" style={{ ["--i" as string]: more.length }}>
            <Link href="/areas" className={TILE}>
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
            <Link href="/settings" className={TILE}>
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

      {/* Плавающая панель и круглая кнопка */}
      <div className="fixed inset-x-3 bottom-[calc(0.25rem+env(safe-area-inset-bottom)*0.45)] z-50 flex items-center gap-2.5">
        <nav className="h-menu flex h-16 min-w-0 flex-1 items-center gap-0.5 rounded-full p-1.5" aria-label="Основная навигация">
          <Link href="/dashboard" prefetch className={itemClass(pathname === "/dashboard")} aria-current={pathname === "/dashboard" ? "page" : undefined}>
            <Home size={21} strokeWidth={1.8} className="shrink-0" />
            <span className="max-w-full truncate">Главная</span>
          </Link>
          {bar.map((section) => {
            const Icon = section.icon;
            const active = section.match(pathname);
            return (
              <Link key={section.key} href={section.href} prefetch className={itemClass(active)} aria-current={active ? "page" : undefined}>
                <Icon size={21} strokeWidth={1.8} className="shrink-0" />
                <span className="max-w-full truncate">{section.label}</span>
              </Link>
            );
          })}
        </nav>
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-label={open ? "Закрыть меню" : "Все разделы"}
          className="h-menu relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full transition-transform active:scale-95"
        >
          <LayoutGrid size={24} strokeWidth={1.8} className={`absolute transition-all duration-300 ${open ? "rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100"}`} />
          <X size={26} strokeWidth={1.8} className={`absolute transition-all duration-300 ${open ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0"}`} />
        </button>
      </div>
    </div>
  );
}
