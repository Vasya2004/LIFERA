"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  GraduationCap,
  HeartPulse,
  Home,
  LayoutGrid,
  Library,
  ListChecks,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Sparkles,
  Target,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { signOut } from "@/app/(app)/areas/actions";
import { useSidebarCollapsed } from "@/hooks/useSidebarCollapsed";
import { toISODate } from "@/lib/doit-dates";
import { dateText, greeting } from "@/lib/habitly";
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
    key: "character",
    label: "Персонаж",
    icon: UserRound,
    href: "/character",
    match: (pathname) => pathname.startsWith("/character"),
  },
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

/** «1 блок», «2 блока», «5 блоков» */
function blocksWord(n: number): string {
  const tail = n % 100;
  if (tail >= 11 && tail <= 14) return "блоков";
  if (n % 10 === 1) return "блок";
  if (n % 10 >= 2 && n % 10 <= 4) return "блока";
  return "блоков";
}

const ACTIVE = "bg-neutral-950 text-white";
const IDLE = "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950";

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
        title={label}
        aria-label={label}
        aria-current={active ? "page" : undefined}
        className={`flex h-11 w-11 items-center justify-center rounded-2xl transition-colors ${active ? ACTIVE : IDLE}`}
      >
        <Icon size={19} className="shrink-0" />
      </Link>
    );
  }
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-3 rounded-2xl px-3.5 py-2 text-[13px] font-medium transition-colors ${active ? ACTIVE : IDLE}`}
    >
      <Icon size={17} className="shrink-0" />
      <span className="truncate">{label}</span>
    </Link>
  );
}

export default function Sidebar({
  sectionOrder,
  userName,
  aiOpenBlocks,
}: {
  sectionOrder?: unknown;
  userName?: string | null;
  /** Сколько блоков сейчас открыто для ИИ (из «Настройки → Доступ ИИ»); null — неизвестно. */
  aiOpenBlocks?: number | null;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useSidebarCollapsed();
  const groups = groupSections(applyOrder(SECTIONS, sectionOrder));
  const onAreas = pathname.startsWith("/areas");

  return (
    <aside
      className={`flex h-full shrink-0 flex-col overflow-hidden rounded-[1.75rem] bg-white text-neutral-950 shadow-[0_1px_0_rgba(0,0,0,0.04)] transition-[width] duration-200 ease-out ${
        collapsed ? "w-[4.75rem]" : "w-[16rem]"
      }`}
      aria-label="Основная навигация"
    >
      {/* Шапка: знак и кнопка сворачивания */}
      <div className={`flex items-center pt-4 ${collapsed ? "flex-col gap-2 px-2" : "justify-between px-5"}`}>
        <Link href="/areas" title="LIFERA" aria-label="LIFERA">
          <Image src="/brand/lifera-mark.svg" alt="LIFERA" width={30} height={30} className="h-[30px] w-auto shrink-0" />
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          title={collapsed ? "Развернуть меню" : "Свернуть меню"}
          aria-label={collapsed ? "Развернуть меню" : "Свернуть меню"}
          className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-950"
        >
          {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
        </button>
      </div>

      {!collapsed && (
        <div className="px-5 pb-1 pt-3">
          <p className="text-[21px] font-medium leading-tight tracking-tight" suppressHydrationWarning>
            {greeting(new Date().getHours(), userName)}
          </p>
          <p className="mt-1.5 text-xs text-neutral-400" suppressHydrationWarning>
            {dateText(toISODate(new Date()))}
          </p>
        </div>
      )}

      {/* Разделы по группам */}
      <nav className={`min-h-0 flex-1 overflow-y-auto pb-3 pt-2 ${collapsed ? "flex flex-col items-center gap-1 px-2" : "px-3"}`}>
        {groups.map((group, index) => (
          <div key={group.title} className={collapsed ? "flex flex-col items-center gap-1" : "mb-2"}>
            {collapsed ? (
              index > 0 && <div className="my-1 h-px w-8 bg-neutral-200" />
            ) : (
              <p className="mb-0.5 mt-1.5 px-3.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">{group.title}</p>
            )}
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
              {index === groups.length - 1 && (
                <NavItem href="/areas" label="Области жизни" icon={LayoutGrid} active={onAreas} collapsed={collapsed} />
              )}
            </div>
          </div>
        ))}
      </nav>

      {/* Низ: карточка «Доступ ИИ», настройки и выход */}
      <div className={`pb-3 ${collapsed ? "flex flex-col items-center gap-1.5 px-2" : "px-3"}`}>
        {collapsed ? (
          <>
            <Link
              href="/settings"
              title={aiOpenBlocks != null ? `Настройки · ИИ: ${aiOpenBlocks} ${blocksWord(aiOpenBlocks)}` : "Настройки"}
              aria-label="Настройки"
              className={`flex h-11 w-11 items-center justify-center rounded-2xl transition-colors ${pathname.startsWith("/settings") ? ACTIVE : IDLE}`}
            >
              <Settings size={19} />
            </Link>
            <form action={signOut}>
              <button type="submit" title="Выйти" aria-label="Выйти" className={`flex h-11 w-11 items-center justify-center rounded-2xl transition-colors ${IDLE}`}>
                <LogOut size={19} />
              </button>
            </form>
          </>
        ) : (
          <>
            {aiOpenBlocks != null && (
              <Link
                href="/settings"
                className="mb-1.5 flex items-center gap-2 rounded-[1.25rem] p-3 text-white transition-opacity hover:opacity-95"
                style={{ background: "var(--nav-accent, #1f5bff)" }}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium leading-tight">Доступ ИИ</span>
                  <span className="mt-0.5 block text-xs text-white/80">
                    Открыто {aiOpenBlocks} {blocksWord(aiOpenBlocks)}
                  </span>
                </span>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-950" aria-hidden="true">
                  <ArrowUpRight size={15} />
                </span>
              </Link>
            )}
            <form action={signOut}>
              <button
                type="submit"
                className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2 text-[13px] font-medium transition-colors ${IDLE}`}
              >
                <LogOut size={17} className="shrink-0" />
                Выйти
              </button>
            </form>
          </>
        )}
      </div>
    </aside>
  );
}
