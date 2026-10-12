// Единый набор стилей интерфейса LIFERA: чёрно-белая гамма, таблетки, крупные скругления.
// Цвет используется только для смысла (ошибка, успех), а не для украшения.

/** Таблетка-вкладка или фильтр: активная чёрная, остальные светло-серые. */
export function pillClass(active: boolean): string {
  return active
    ? "bg-neutral-950 text-white"
    : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200 hover:text-neutral-950";
}

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-2 rounded-full text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50";

export const BUTTON = {
  /** Главное действие на странице: чёрная таблетка. */
  primary: `${BUTTON_BASE} bg-neutral-950 text-white hover:bg-neutral-800`,
  /** Вторичное действие: серая таблетка. */
  secondary: `${BUTTON_BASE} bg-neutral-100 text-neutral-900 hover:bg-neutral-200`,
  /** Необратимое действие. */
  danger: `${BUTTON_BASE} bg-red-600 text-white hover:bg-red-700`,
  /** Действие без заливки. */
  ghost: `${BUTTON_BASE} text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950`,
} as const;

export const BUTTON_SIZE = {
  md: "px-5 py-2.5",
  sm: "px-3.5 py-2 text-[13px]",
} as const;

/** Карточка: белая, крупное скругление, тонкая рамка. Внутренний отступ задаёт место использования (обычно p-5). */
export const CARD = "rounded-3xl border border-neutral-200 bg-white";
