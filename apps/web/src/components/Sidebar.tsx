"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  Archive,
  ChevronLeft,
  ChevronsRight,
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
  Settings,
  Target,
  TrendingUp,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { signOut } from "@/app/(app)/areas/actions";
import { applyOrder } from "@/lib/sidebar-order";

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

/** Есть ли у блока доп. страницы помимо самого блока — от этого зависит, раскрывать ли подменю. */
function getSubpageCount(sectionKey: string, lifeAreasCount: number) {
  if (sectionKey === "vaultera") return VAULTERA_ITEMS.length;
  if (sectionKey === "doit") return DOIT_ITEMS.length;
  if (sectionKey === "wealthera") return WEALTHERA_ITEMS.length;
  if (sectionKey === "areas") return lifeAreasCount;
  return 0;
}

const VAULTERA_ITEMS = [
  { label: "Кино", href: "/vaultera/movies", icon: Clapperboard },
  { label: "Игры", href: "/vaultera/games", icon: Gamepad2 },
  { label: "Активности", href: "/vaultera/activities", icon: Activity },
  { label: "Вещи", href: "/vaultera/things", icon: Package },
  { label: "Путешествия", href: "/vaultera/travel", icon: Map },
];

// doit — теперь одна страница, отдельного подменю для неё нет.
const DOIT_ITEMS: { label: string; href: string; icon: LucideIcon }[] = [];

const WEALTHERA_ITEMS = [
  { label: "Дашборд", href: "/wealthera/dashboard", icon: LayoutDashboard },
  { label: "Счета", href: "/wealthera/accounts", icon: Landmark },
  { label: "Портфель", href: "/wealthera/portfolio", icon: TrendingUp },
];

const AREAS_SECTION: Section = {
  key: "areas",
  label: "Мои области жизни",
  icon: LayoutGrid,
  href: "/areas",
  match: (pathname) => pathname.startsWith("/areas"),
};

export const SECTIONS: Section[] = [
  {
    key: "character",
    label: "ПЕРСОНАЖ",
    icon: UserRound,
    href: "/character",
    match: (pathname) => pathname.startsWith("/character"),
  },
  {
    key: "vaultera",
    label: "ВПЕЧАТЛЕНИЯ",
    icon: Archive,
    href: "/vaultera/movies",
    match: (pathname) => pathname.startsWith("/vaultera"),
  },
  {
    key: "doit",
    label: "doit",
    icon: ListChecks,
    href: "/doit/dashboard",
    match: (pathname) => pathname.startsWith("/doit"),
  },
  {
    key: "wealthera",
    label: "WEALTHERA",
    icon: Wallet,
    href: "/wealthera/dashboard",
    match: (pathname) => pathname.startsWith("/wealthera"),
  },
  {
    key: "health",
    label: "ЗДОРОВЬЕ",
    icon: HeartPulse,
    href: "/health",
    match: (pathname) => pathname.startsWith("/health"),
  },
  {
    key: "goals",
    label: "ЦЕЛИ",
    icon: Target,
    href: "/goals",
    match: (pathname) => pathname.startsWith("/goals"),
  },
  {
    key: "archive",
    label: "АРХИВ",
    icon: Library,
    href: "/archive",
    match: (pathname) => pathname.startsWith("/archive"),
  },
  {
    key: "skills",
    label: "НАВЫКИ",
    icon: GraduationCap,
    href: "/skills",
    match: (pathname) => pathname.startsWith("/skills"),
  },
];

function PanelLink({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors ${
        active
          ? "bg-neutral-800 text-white"
          : "text-neutral-400 hover:bg-neutral-800/60 hover:text-neutral-200"
      }`}
    >
      <Icon size={16} className="shrink-0" />
      <span className="truncate">{label}</span>
    </Link>
  );
}

export default function Sidebar({
  lifeAreas,
  sectionOrder,
}: {
  lifeAreas: LifeArea[];
  sectionOrder?: unknown;
}) {
  const pathname = usePathname();
  const orderedSections = applyOrder(SECTIONS, sectionOrder);
  const activeSection = SECTIONS.find((s) => s.match(pathname)) ?? AREAS_SECTION;
  const subpageCount = getSubpageCount(activeSection.key, lifeAreas.length);
  const [panelCollapsed, setPanelCollapsed] = useState(subpageCount === 0);
  const lastSectionKey = useRef(activeSection.key);

  // При переходе в другой блок подменю авто-раскрывается, если в блоке есть доп. страницы,
  // и авто-сворачивается, если их нет; внутри одного блока ручной тоггл не перебивается.
  useEffect(() => {
    if (lastSectionKey.current === activeSection.key) return;
    lastSectionKey.current = activeSection.key;
    setPanelCollapsed(subpageCount === 0);
  }, [activeSection.key, subpageCount]);

  // Если в блоке нет доп. страниц, раскрывать подменю нечем — держим его закрытым всегда.
  useEffect(() => {
    if (subpageCount === 0) setPanelCollapsed(true);
  }, [subpageCount]);

  function togglePanel() {
    setPanelCollapsed((prev) => !prev);
  }

  return (
    <div className="flex h-full shrink-0 overflow-hidden rounded-3xl bg-black shadow-lg">
      {/* Иконка-полоса */}
      <aside className="flex h-full w-20 shrink-0 flex-col items-center py-3">
        <nav className="flex flex-1 flex-col items-center gap-1.5 px-2">
          {subpageCount > 0 && (
            <div
              className={`flex w-full flex-col items-center overflow-hidden transition-all duration-300 ease-in-out ${
                panelCollapsed ? "max-h-24 opacity-100" : "max-h-0 opacity-0"
              }`}
            >
              <button
                type="button"
                onClick={togglePanel}
                title="Показать подменю"
                className="flex h-14 w-16 items-center justify-center rounded-2xl text-neutral-400 transition-colors hover:bg-neutral-900 hover:text-neutral-200"
              >
                <ChevronsRight size={28} className="shrink-0" />
              </button>

              <div className="my-1 h-px w-10 shrink-0 bg-neutral-800" />
            </div>
          )}

          <Link
            href="/areas"
            title="Области"
            className={`flex h-14 w-16 items-center justify-center rounded-2xl transition-colors ${
              activeSection.key === "areas" && pathname !== "/areas"
                ? "bg-white text-black"
                : "text-neutral-400 hover:bg-neutral-900 hover:text-neutral-200"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={
                activeSection.key === "areas" && pathname !== "/areas"
                  ? "/brand/lifera-mark.svg"
                  : "/brand/lifera-mark-dark.svg"
              }
              alt="Области"
              className="h-8 w-auto shrink-0"
            />
          </Link>

          <Link
            href="/areas"
            title="Главный дашборд"
            className={`flex h-14 w-16 items-center justify-center rounded-2xl transition-colors ${
              activeSection.key === "areas" && pathname === "/areas"
                ? "bg-white text-black"
                : "text-neutral-400 hover:bg-neutral-900 hover:text-neutral-200"
            }`}
          >
            <Home size={26} className="shrink-0" />
          </Link>

          {orderedSections.map((section) => {
            const isActive = section.key === activeSection.key;
            const Icon = section.icon;
            return (
              <Link
                key={section.key}
                href={section.href}
                title={section.label}
                className={`flex h-14 w-16 items-center justify-center rounded-2xl transition-colors ${
                  isActive
                    ? "bg-white text-black"
                    : "text-neutral-400 hover:bg-neutral-900 hover:text-neutral-200"
                }`}
              >
                <Icon size={26} className="shrink-0" />
              </Link>
            );
          })}
        </nav>

        <Link
          href="/settings"
          title="Настройки"
          className={`flex h-14 w-16 items-center justify-center rounded-2xl transition-colors ${
            pathname.startsWith("/settings")
              ? "bg-white text-black"
              : "text-neutral-400 hover:bg-neutral-900 hover:text-neutral-200"
          }`}
        >
          <Settings size={26} className="shrink-0" />
        </Link>

        <form action={signOut}>
          <button
            type="submit"
            title="Выйти"
            className="flex h-14 w-16 items-center justify-center rounded-2xl text-neutral-400 transition-colors hover:bg-neutral-900 hover:text-neutral-200"
          >
            <LogOut size={26} className="shrink-0" />
          </button>
        </form>
      </aside>

      {/* Панель-остров с подразделами активного блока */}
      <aside
        className={`flex h-full shrink-0 flex-col overflow-hidden border-neutral-900 bg-neutral-950 text-neutral-100 transition-all duration-300 ease-in-out ${
          panelCollapsed ? "w-0 border-l-0 opacity-0" : "w-64 border-l opacity-100"
        }`}
      >
        <div className="flex h-full w-64 shrink-0 flex-col">
          <div className="flex items-center justify-between px-4 py-4">
            <span className="text-sm font-semibold tracking-wide">{activeSection.label}</span>
            <button
              type="button"
              onClick={togglePanel}
              title="Скрыть подменю"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-800 hover:text-white"
            >
              <ChevronLeft size={20} />
            </button>
          </div>

          <nav className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-4">
            {activeSection.key === "vaultera" && (
              <div className="flex flex-col gap-0.5">
                {VAULTERA_ITEMS.map((item) => (
                  <PanelLink
                    key={item.href}
                    href={item.href}
                    label={item.label}
                    icon={item.icon}
                    active={pathname === item.href}
                  />
                ))}
              </div>
            )}

            {activeSection.key === "doit" && (
              <div className="flex flex-col gap-0.5">
                {DOIT_ITEMS.map((item) => (
                  <PanelLink
                    key={item.href}
                    href={item.href}
                    label={item.label}
                    icon={item.icon}
                    active={pathname === item.href}
                  />
                ))}
              </div>
            )}

            {activeSection.key === "wealthera" && (
              <div className="flex flex-col gap-0.5">
                {WEALTHERA_ITEMS.map((item) => (
                  <PanelLink
                    key={item.href}
                    href={item.href}
                    label={item.label}
                    icon={item.icon}
                    active={pathname === item.href}
                  />
                ))}
              </div>
            )}

            {activeSection.key === "areas" && (
              <div className="flex flex-col gap-0.5">
                <PanelLink href="/areas" label="Главный дашборд" icon={LayoutDashboard} active={pathname === "/areas"} />
                {lifeAreas.map((area) => (
                  <PanelLink
                    key={area.id}
                    href={`/areas/${area.id}`}
                    label={area.name}
                    icon={LayoutGrid}
                    active={pathname === `/areas/${area.id}`}
                  />
                ))}
              </div>
            )}
          </nav>
        </div>
      </aside>
    </div>
  );
}
