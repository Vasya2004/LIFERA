import {
  Activity,
  LayoutGrid,
  Clapperboard,
  Gamepad2,
  Landmark,
  LayoutDashboard,
  Map,
  Package,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

export type SubItem = { label: string; href: string; icon: LucideIcon };

export const VAULTERA_ITEMS: SubItem[] = [
  { label: "Кино", href: "/vaultera/movies", icon: Clapperboard },
  { label: "Игры", href: "/vaultera/games", icon: Gamepad2 },
  { label: "Активности", href: "/vaultera/activities", icon: Activity },
  { label: "Вещи", href: "/vaultera/things", icon: Package },
  { label: "Путешествия", href: "/vaultera/travel", icon: Map },
];

export const WEALTHERA_ITEMS: SubItem[] = [
  { label: "Дашборд", href: "/wealthera/dashboard", icon: LayoutDashboard },
  { label: "Счета", href: "/wealthera/accounts", icon: Landmark },
  { label: "Портфель", href: "/wealthera/portfolio", icon: TrendingUp },
];

export type LifeAreaLink = { id: string; name: string };

/**
 * Вкладки раздела для верхней панели: только у разделов, где есть подстраницы.
 * Подразделы живут только здесь, в боковом меню их нет.
 */
export function tabsForPath(pathname: string, areas: readonly LifeAreaLink[] = []): SubItem[] {
  if (pathname.startsWith("/vaultera")) return VAULTERA_ITEMS;
  if (pathname.startsWith("/wealthera")) return WEALTHERA_ITEMS;
  if (pathname === "/areas" || pathname.startsWith("/areas/")) {
    return [
      { label: "Обзор", href: "/areas", icon: LayoutDashboard },
      ...areas.map((area) => ({ label: area.name, href: `/areas/${area.id}`, icon: LayoutGrid })),
    ];
  }
  return [];
}

/** Активна ли вкладка: «Обзор областей» (/areas) совпадает только точно, иначе она горела бы на странице любой области. */
export function isTabActive(pathname: string, href: string): boolean {
  if (pathname === href) return true;
  return href !== "/areas" && pathname.startsWith(`${href}/`);
}
