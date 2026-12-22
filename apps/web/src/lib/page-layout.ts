// Единая сетка страниц: одна ширина контейнера на раздел, одни отступы на всё приложение.

export type PageWidth = "narrow" | "default" | "wide";

/** Максимальная ширина содержимого. */
export const PAGE_MAX_WIDTH: Record<PageWidth, string> = {
  narrow: "max-w-3xl",
  default: "max-w-[120rem]",
  wide: "max-w-[120rem]",
};

/** Совпадение по границе сегмента: «/areas» и «/areas/1», но не «/areas-old». */
function inSection(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** Ширина страницы по адресу. Все страницы на одной ширине контейнера; «narrow» оставлен для узких страниц, если они появятся. */
export function pageWidthFor(pathname: string): PageWidth {
  if (["/vaultera"].some((prefix) => inSection(pathname, prefix))) return "wide";
  return "default";
}

/** Стеклянные страницы: фон-картинка занимает всё окно, а не отдельную карточку. */
export function isHomePath(pathname: string): boolean {
  return pathname === "/dashboard" || pathname === "/doit/dashboard";
}

/** Страницы, которые сами управляют своим контейнером (стеклянные рисуют и фон, и сетку сами). */
export function managesOwnFrame(pathname: string): boolean {
  // Детальная статистика привычки уже рисует собственный широкий контейнер.
  // Общий PageFrame здесь дал бы второй набор отступов и визуально сужал страницу.
  return isHomePath(pathname) || inSection(pathname, "/doit/habits");
}

/**
 * Отступы контейнера: по бокам 20 / 32 / 40 / 48 px, сверху 24, снизу 40.
 * Вкладки раздела (если есть) стоят над контейнером и имеют свой отступ.
 */
export const PAGE_PADDING = "px-5 pb-10 pt-6 sm:px-8 lg:px-10 2xl:px-12";
