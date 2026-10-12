"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  GraduationCap,
  HeartPulse,
  Home,
  LayoutDashboard,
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
import { VAULTERA_ITEMS, WEALTHERA_ITEMS, type SubItem } from "@/lib/nav-items";
import { applyOrder } from "@/lib/sidebar-order";
import { groupSections } from "@/lib/sidebar-groups";

type LifeArea = {
  id: string;
  name: string;
};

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
  expandable,
  open,
  onToggle,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  collapsed: boolean;
  expandable?: boolean;
  open?: boolean;
  onToggle?: () => void;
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
    <div className={`flex items-center rounded-2xl transition-colors ${active ? ACTIVE : IDLE}`}>
      <Link href={href} aria-current={active ? "page" : undefined} className="flex min-w-0 flex-1 items-center gap-3 px-3.5 py-2 text-[13px] font-medium">
        <Icon size={17} className="shrink-0" />
        <span className="truncate">{label}</span>
      </Link>
      {expandable && (
        <button
          type="button"
          onClick={onToggle}
          aria-label={open ? `Свернуть: ${label}` : `Развернуть: ${label}`}
          aria-expanded={open}
          className="mr-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-full opacity-70 transition-opacity hover:opacity-100"
        >
          <ChevronDown size={15} className={`transition-transform duration-200 ${open ? "" : "-rotate-90"}`} />
        </button>
      )}
    </div>
  );
}

function SubList({ items, pathname }: { items: SubItem[]; pathname: string }) {
  return (
    <div className="mb-1 ml-3 mt-1 flex flex-col gap-0.5">
      {items.map((item) => {
        const active = pathname === item.href;
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-2.5 rounded-xl px-3 py-1.5 text-xs transition-colors ${
              active ? "bg-neutral-100 font-medium text-neutral-950" : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950"
            }`}
          >
            <Icon size={14} className="shrink-0" />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </div>
  );
}

export default function Sidebar({
  lifeAreas,
  sectionOrder,
  userName,
  aiOpenBlocks,
}: {
  lifeAreas: LifeArea[];
  sectionOrder?: unknown;
  userName?: string | null;
  /** Сколько блоков сейчас открыто для ИИ (из «Настройки → Доступ ИИ»); null — неизвестно. */
  aiOpenBlocks?: number | null;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useSidebarCollapsed();
  // Ручное раскрытие подпунктов; пока не трогали — раскрыт тот раздел, где мы сейчас
  const [manual, setManual] = useState<Record<string, boolean>>({});

  const groups = groupSections(applyOrder(SECTIONS, sectionOrder));
  const areaItems: SubItem[] = lifeAreas.map((area) => ({ label: area.name, href: `/areas/${area.id}`, icon: LayoutGrid }));
  const children: Record<string, SubItem[]> = {
    vaultera: VAULTERA_ITEMS,
    wealthera: WEALTHERA_ITEMS,
    areas: [{ label: "Обзор областей", href: "/areas", icon: LayoutDashboard }, ...areaItems],
  };
  const onAreas = pathname.startsWith("/areas");

  function isOpen(key: string, active: boolean) {
    return manual[key] ?? active;
  }
  function toggle(key: string, active: boolean) {
    setManual((current) => ({ ...current, [key]: !(current[key] ?? active) }));
  }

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
              {group.items.map((section) => {
                const active = section.match(pathname);
                const sub = children[section.key];
                const open = sub ? isOpen(section.key, active) : false;
                return (
                  <div key={section.key}>
                    <NavItem
                      href={section.href}
                      label={section.label}
                      icon={section.icon}
                      active={active}
                      collapsed={collapsed}
                      expandable={Boolean(sub)}
                      open={open}
                      onToggle={() => toggle(section.key, active)}
                    />
                    {!collapsed && sub && open && <SubList items={sub} pathname={pathname} />}
                  </div>
                );
              })}
              {index === groups.length - 1 && (
                <div>
                  <NavItem
                    href="/areas"
                    label="Области жизни"
                    icon={LayoutGrid}
                    active={onAreas}
                    collapsed={collapsed}
                    expandable={lifeAreas.length > 0}
                    open={isOpen("areas", onAreas)}
                    onToggle={() => toggle("areas", onAreas)}
                  />
                  {!collapsed && lifeAreas.length > 0 && isOpen("areas", onAreas) && <SubList items={children.areas} pathname={pathname} />}
                </div>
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
