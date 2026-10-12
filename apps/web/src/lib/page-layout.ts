// Единая сетка страниц: одна ширина контейнера на раздел, одни отступы на всё приложение.

export type PageWidth = "narrow" | "default" | "wide";

/** Максимальная ширина содержимого. */
export const PAGE_MAX_WIDTH: Record<PageWidth, string> = {
  narrow: "max-w-3xl",
  default: "max-w-6xl",
  wide: "max-w-[90rem]",
};

/** Совпадение по границе сегмента: «/areas» и «/areas/1», но не «/areas-old». */
function inSection(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** Ширина страницы по адресу: настройки и области читаются узко, коллекции с постерами — широко. */
export function pageWidthFor(pathname: string): PageWidth {
  if (["/settings", "/areas", "/character"].some((prefix) => inSection(pathname, prefix))) return "narrow";
  if (["/vaultera", "/dashboard"].some((prefix) => inSection(pathname, prefix))) return "wide";
  return "default";
}

/** Страницы, которые сами управляют своим контейнером (например, «Привычки» с собственной вёрсткой). */
export function managesOwnFrame(pathname: string): boolean {
  return inSection(pathname, "/doit");
}

/**
 * Отступы контейнера: по бокам 20 / 32 / 40 px, сверху 24, снизу 40.
 * Вкладки раздела (если есть) стоят над контейнером и имеют свой отступ.
 */
export const PAGE_PADDING = "px-5 pb-10 pt-6 sm:px-8 lg:px-10";
