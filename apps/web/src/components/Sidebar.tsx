"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  ChevronDown,
  Clapperboard,
  Gamepad2,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  LayoutDashboard,
  LayoutGrid,
  Library,
  ListChecks,
  LogOut,
  Map,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { signOut } from "@/app/(app)/areas/actions";
import { useSidebarCollapsed } from "@/hooks/useSidebarCollapsed";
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

type SubItem = { label: string; href: string; icon: LucideIcon };

const VAULTERA_ITEMS: SubItem[] = [
  { label: "Кино", href: "/vaultera/movies", icon: Clapperboard },
  { label: "Игры", href: "/vaultera/games", icon: Gamepad2 },
  { label: "Активности", href: "/vaultera/activities", icon: Activity },
  { label: "Вещи", href: "/vaultera/things", icon: Package },
  { label: "Путешествия", href: "/vaultera/travel", icon: Map },
];

const WEALTHERA_ITEMS: SubItem[] = [
  { label: "Дашборд", href: "/wealthera/dashboard", icon: LayoutDashboard },
  { label: "Счета", href: "/wealthera/accounts", icon: Landmark },
  { label: "Портфель", href: "/wealthera/portfolio", icon: TrendingUp },
];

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

const ACTIVE = "text-white [background:linear-gradient(135deg,#7C5CFF,#FF5CA6)]";
const IDLE = "text-neutral-400 hover:bg-white/[0.07] hover:text-white";

/** Пункт меню. В свёрнутом виде — только иконка с подсказкой. */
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
        <Icon size={20} className="shrink-0" />
      </Link>
    );
  }
  return (
    <div className={`flex items-center rounded-xl transition-colors ${active ? ACTIVE : IDLE}`}>
      <Link href={href} aria-current={active ? "page" : undefined} className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-sm font-medium">
        <Icon size={18} className="shrink-0" />
        <span className="truncate">{label}</span>
      </Link>
      {expandable && (
        <button
          type="button"
          onClick={onToggle}
          aria-label={open ? `Свернуть: ${label}` : `Развернуть: ${label}`}
          aria-expanded={open}
          className="mr-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg opacity-70 transition-opacity hover:opacity-100"
        >
          <ChevronDown size={16} className={`transition-transform duration-200 ${open ? "" : "-rotate-90"}`} />
        </button>
      )}
    </div>
  );
}

function SubList({ items, pathname }: { items: SubItem[]; pathname: string }) {
  return (
    <div className="ml-[1.375rem] mt-0.5 flex flex-col gap-0.5 border-l border-white/10 pl-2.5">
      {items.map((item) => {
        const active = pathname === item.href;
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors ${
              active ? "bg-white/10 text-white" : "text-neutral-400 hover:bg-white/[0.06] hover:text-white"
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
  const initial = (userName?.trim().charAt(0) || "?").toUpperCase();
  const onAreas = pathname.startsWith("/areas");

  function isOpen(key: string, active: boolean) {
    return manual[key] ?? active;
  }
  function toggle(key: string, active: boolean) {
    setManual((current) => ({ ...current, [key]: !(current[key] ?? active) }));
  }

  const homeActive = pathname === "/dashboard";

  return (
    <aside
      className={`flex h-full shrink-0 flex-col overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#111318] text-neutral-100 shadow-[0_18px_55px_rgba(17,19,24,0.22)] transition-[width] duration-200 ease-out ${
        collapsed ? "w-[4.5rem]" : "w-[15.5rem]"
      }`}
      aria-label="Основная навигация"
    >
      {/* Шапка */}
      <div className={`flex items-center py-3 ${collapsed ? "flex-col gap-2 px-2" : "justify-between px-4"}`}>
        <Link href="/areas" title="LIFERA" className="flex items-center gap-2.5">
          <Image src="/brand/lifera-mark-dark.svg" alt="LIFERA" width={28} height={28} className="h-7 w-auto shrink-0" />
          {!collapsed && <span className="text-sm font-semibold tracking-[0.18em]">LIFERA</span>}
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          title={collapsed ? "Развернуть меню" : "Свернуть меню"}
          aria-label={collapsed ? "Развернуть меню" : "Свернуть меню"}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-white/[0.07] hover:text-white"
        >
          {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
      </div>

      {/* Разделы по группам */}
      <nav className={`min-h-0 flex-1 overflow-y-auto pb-3 ${collapsed ? "flex flex-col items-center gap-1 px-2" : "px-3"}`}>
        {groups.map((group, index) => (
          <div key={group.title} className={collapsed ? "flex flex-col items-center gap-1" : "mb-3"}>
            {collapsed ? (
              index > 0 && <div className="my-1 h-px w-8 bg-white/10" />
            ) : (
              <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500">{group.title}</p>
            )}
            <div className={collapsed ? "flex flex-col items-center gap-1" : "flex flex-col gap-0.5"}>
              {index === 0 && (
                <NavItem href="/dashboard" label="Главная" icon={Home} active={homeActive} collapsed={collapsed} />
              )}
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

      {/* Низ: профиль, доступ ИИ, выход */}
      <div className={`border-t border-white/10 py-3 ${collapsed ? "flex flex-col items-center gap-1.5 px-2" : "px-3"}`}>
        {collapsed ? (
          <>
            <Link
              href="/settings"
              title={aiOpenBlocks != null ? `Настройки · ИИ: ${aiOpenBlocks} ${blocksWord(aiOpenBlocks)}` : "Настройки"}
              aria-label="Настройки"
              className={`flex h-11 w-11 items-center justify-center rounded-2xl transition-colors ${pathname.startsWith("/settings") ? ACTIVE : IDLE}`}
            >
              <Settings size={20} />
            </Link>
            <form action={signOut}>
              <button type="submit" title="Выйти" aria-label="Выйти" className="flex h-11 w-11 items-center justify-center rounded-2xl text-neutral-400 transition-colors hover:bg-white/[0.07] hover:text-white">
                <LogOut size={20} />
              </button>
            </form>
          </>
        ) : (
          <div className="flex items-center gap-2.5">
            <Link
              href="/settings"
              aria-current={pathname.startsWith("/settings") ? "page" : undefined}
              className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors ${pathname.startsWith("/settings") ? "bg-white/10" : "hover:bg-white/[0.07]"}`}
            >
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white"
                style={{ background: "linear-gradient(135deg,#7C5CFF,#FF5CA6)" }}
                aria-hidden="true"
              >
                {initial}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{userName || "Настройки"}</span>
                <span className="flex items-center gap-1 truncate text-[11px] text-emerald-300/90">
                  {aiOpenBlocks != null ? (
                    <>
                      <ShieldCheck size={11} className="shrink-0" />
                      ИИ: {aiOpenBlocks} {blocksWord(aiOpenBlocks)}
                    </>
                  ) : (
                    <span className="text-neutral-500">Настройки</span>
                  )}
                </span>
              </span>
            </Link>
            <form action={signOut}>
              <button type="submit" title="Выйти" aria-label="Выйти" className="flex h-9 w-9 items-center justify-center rounded-xl text-neutral-400 transition-colors hover:bg-white/[0.07] hover:text-white">
                <LogOut size={17} />
              </button>
            </form>
          </div>
        )}
      </div>
    </aside>
  );
}
