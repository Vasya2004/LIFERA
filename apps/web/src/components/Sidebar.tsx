"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  GraduationCap,
  HeartPulse,
  Home,
  Library,
  ListChecks,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Sparkles,
  Trophy,
  Target,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { signOut } from "@/app/(app)/areas/actions";
import { useIsMac } from "@/hooks/useIsMac";
import { useSidebarCollapsed } from "@/hooks/useSidebarCollapsed";
import { applyOrder } from "@/lib/sidebar-order";
import { groupSections } from "@/lib/sidebar-groups";

type Section = {
  key: string;
  label: string;
  icon: LucideIcon;
  href: string;
  match: (pathname: string) => boolean;
};

/** Общий список разделов: его же используют мобильное меню и настройки порядка блоков. */
export const SECTIONS: Section[] = [
  {
    key: "vaultera",
    label: "Впечатления",
    icon: Sparkles,
    href: "/vaultera/movies",
    match: (pathname) => pathname.startsWith("/vaultera"),
  },
  {
    key: "doit",
    label: "Привычки",
    icon: ListChecks,
    href: "/doit/dashboard",
    match: (pathname) => pathname.startsWith("/doit"),
  },
  {
    key: "wealthera",
    label: "Капитал",
    icon: Wallet,
    href: "/wealthera/dashboard",
    match: (pathname) => pathname.startsWith("/wealthera"),
  },
  {
    key: "health",
    label: "Здоровье",
    icon: HeartPulse,
    href: "/health",
    match: (pathname) => pathname.startsWith("/health"),
  },
  {
    key: "goals",
    label: "Цели",
    icon: Target,
    href: "/goals",
    match: (pathname) => pathname.startsWith("/goals"),
  },
  {
    key: "achievements",
    label: "Достижения",
    icon: Trophy,
    href: "/achievements",
    match: (pathname) => pathname.startsWith("/achievements"),
  },
  {
    key: "archive",
    label: "Архив",
    icon: Library,
    href: "/archive",
    match: (pathname) => pathname.startsWith("/archive"),
  },
  {
    key: "skills",
    label: "Навыки",
    icon: GraduationCap,
    href: "/skills",
    match: (pathname) => pathname.startsWith("/skills"),
  },
];

const FOCUS = "focus-visible:outline-offset-[-2px] active:scale-[0.985]";
const ACTIVE = "bg-[var(--h-pill-bg)] text-[var(--h-pill-text)]";
const IDLE = "text-[var(--h-sub)] hover:bg-[var(--h-chip)] hover:text-[var(--h-text)]";

/** Пункт меню-таблетка. В свёрнутом виде — только иконка с подсказкой. */
function NavItem({
  href,
  label,
  icon: Icon,
  active,
  collapsed,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  collapsed: boolean;
}) {
  if (collapsed) {
    return (
      <Link
        href={href}
        aria-label={label}
        aria-current={active ? "page" : undefined}
        className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-[background-color,color,transform] ${FOCUS} ${active ? ACTIVE : IDLE}`}
      >
        <Icon size={22} className="shrink-0" />
      </Link>
    );
  }
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-3.5 rounded-2xl px-4 py-2.5 text-[15px] font-medium transition-[background-color,color,transform] ${FOCUS} ${active ? ACTIVE : IDLE}`}
    >
      <Icon size={20} className="shrink-0" />
      <span className="truncate">{label}</span>
    </Link>
  );
}

export default function Sidebar({ sectionOrder, userName }: { sectionOrder?: unknown; userName?: string | null }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useSidebarCollapsed();
  const groups = groupSections(applyOrder(SECTIONS, sectionOrder));
  const initial = (userName?.trim().charAt(0) || "?").toUpperCase();
  const nav = useRef<HTMLElement>(null);
  const isMac = useIsMac();
  const openPalette = () => window.dispatchEvent(new Event("lifera:palette"));

  // Если разделов больше, чем влезает по высоте, активный всегда виден
  useEffect(() => {
    nav.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: "nearest" });
  }, [pathname, collapsed]);

  return (
    <aside
      className={`flex h-full shrink-0 flex-col ${collapsed ? "overflow-visible" : "overflow-hidden"} rounded-[1.75rem] h-menu transition-[width] duration-200 ease-out ${
        collapsed ? "w-[4.75rem]" : "w-[16rem]"
      }`}
      aria-label="Основная навигация"
    >
      {/* Шапка. Развёрнуто: знак с названием и кнопка «свернуть». Свёрнуто: знак сам кнопка «развернуть» */}
      {collapsed ? (
        <div className="flex justify-center px-2 pb-3 pt-4">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="Развернуть меню"
            className="group relative flex h-12 w-12 items-center justify-center rounded-2xl transition-colors hover:bg-[var(--h-chip)] focus-visible:bg-[var(--h-chip)]"
          >
            <Image
              src="/brand/lifera-mark.svg"
              alt=""
              width={30}
              height={30}
              className="h-logo h-[30px] w-auto transition-opacity duration-150 group-hover:opacity-0 group-focus-visible:opacity-0"
            />
            <PanelLeftOpen
              size={22}
              aria-hidden="true"
              className="absolute text-[var(--h-sub)] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
            />
            <span
              role="tooltip"
              className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-xl bg-neutral-950 px-3 py-1.5 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
            >
              Развернуть меню
            </span>
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between px-5 pb-3 pt-4">
          <Link href="/dashboard" title="Главная" aria-label="LIFERA, главная" className="flex items-center gap-2.5">
            <Image src="/brand/lifera-mark.svg" alt="" width={30} height={30} className="h-logo h-[30px] w-auto shrink-0" />
            <span className="text-[15px] font-semibold tracking-[0.2em]">LIFERA</span>
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            title="Свернуть меню"
            aria-label="Свернуть меню"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--h-sub)] transition-colors hover:bg-[var(--h-chip)] hover:text-[var(--h-text)]"
          >
            <PanelLeftClose size={19} />
          </button>
        </div>
      )}

      {/* Разделы по группам */}
      <nav ref={nav} className={`min-h-0 flex-1 overflow-y-auto pb-3 pt-2 ${collapsed ? "flex flex-col items-center gap-1 px-2" : "flex flex-col gap-0.5 px-3"}`}>
        {collapsed ? (
          <button
            type="button"
            onClick={openPalette}
            aria-label="Поиск и команды"
            title={`Поиск (${isMac ? "⌘K" : "Ctrl K"})`}
            className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-[background-color,color,transform] ${FOCUS} ${IDLE}`}
          >
            <Search size={22} className="shrink-0" />
          </button>
        ) : (
          <button
            type="button"
            onClick={openPalette}
            aria-label="Поиск и команды"
            className={`mb-1 flex items-center gap-3.5 rounded-2xl border border-[var(--h-border)] bg-[var(--h-chip)] px-4 py-2.5 text-[15px] font-medium transition-[background-color,color,transform] ${FOCUS} ${IDLE}`}
          >
            <Search size={20} className="shrink-0" />
            <span className="truncate">Поиск</span>
            <kbd className="ml-auto shrink-0 text-[11px] opacity-70">{isMac ? "⌘K" : "Ctrl K"}</kbd>
          </button>
        )}
        {groups.map((group, index) => (
          <div key={group.title} className={collapsed ? "flex flex-col items-center gap-1" : "flex flex-col gap-0.5"}>
            <div className={collapsed ? "flex flex-col items-center gap-1" : "flex flex-col gap-0.5"}>
              {index === 0 && <NavItem href="/dashboard" label="Главная" icon={Home} active={pathname === "/dashboard"} collapsed={collapsed} />}
              {group.items.map((section) => (
                <NavItem
                  key={section.key}
                  href={section.href}
                  label={section.label}
                  icon={section.icon}
                  active={section.match(pathname)}
                  collapsed={collapsed}
                />
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Низ: профиль, настройки, выход */}
      <div className={`pb-3 ${collapsed ? "flex flex-col items-center gap-1.5 px-2" : "px-3"}`}>
        {collapsed ? (
          <>
            <Link
              href="/settings"
              aria-label="Настройки"
              className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-colors ${pathname.startsWith("/settings") ? ACTIVE : IDLE}`}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--h-pill-bg)] text-xs font-medium text-[var(--h-pill-text)]">{initial}</span>
            </Link>
            <form action={signOut}>
              <button type="submit" aria-label="Выйти" className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-colors ${IDLE}`}>
                <LogOut size={22} />
              </button>
            </form>
          </>
        ) : (
          <div className="flex items-center gap-1">
            <Link
              href="/settings"
              aria-current={pathname.startsWith("/settings") ? "page" : undefined}
              className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl px-2.5 py-2 transition-colors ${pathname.startsWith("/settings") ? ACTIVE : IDLE}`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-medium ${
                  pathname.startsWith("/settings") ? "bg-[var(--h-pill-text)] text-[var(--h-pill-bg)]" : "bg-[var(--h-pill-bg)] text-[var(--h-pill-text)]"
                }`}
                aria-hidden="true"
              >
                {initial}
              </span>
              <span className="truncate text-[15px] font-medium">{userName || "Настройки"}</span>
              <Settings size={17} className="ml-auto shrink-0 opacity-60" aria-hidden="true" />
            </Link>
            <form action={signOut}>
              <button type="submit" title="Выйти" aria-label="Выйти" className={`flex h-10 w-10 items-center justify-center rounded-2xl transition-colors ${IDLE}`}>
                <LogOut size={20} />
              </button>
            </form>
          </div>
        )}
      </div>
    </aside>
  );
}
