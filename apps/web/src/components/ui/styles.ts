// Единый набор стилей интерфейса LIFERA: стекло, таблетки, крупные скругления.
// Цвета берутся из переменных стекла (styles/glass.css), поэтому светлая и тёмная темы работают сами.
// Цвет вне акцента используется только для смысла (ошибка, успех).

/** Таблетка-вкладка или фильтр: активная контрастная (чёрная на светлом, светлая на тёмном), остальные стеклянные. */
export function pillClass(active: boolean): string {
  return active
    ? "bg-[var(--h-pill-bg)] text-[var(--h-pill-text)]"
    : "border border-[var(--h-border)] bg-[var(--h-chip)] text-[var(--h-sub)] backdrop-blur-xl hover:bg-[var(--h-raise)] hover:text-[var(--h-text)]";
}

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-2 rounded-full text-sm font-medium transition-[background-color,color,transform,filter] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50";

export const BUTTON = {
  /** Главное действие на странице: оранжевая таблетка. */
  primary: `${BUTTON_BASE} bg-[linear-gradient(135deg,var(--h-accent-2),var(--h-accent))] text-white hover:brightness-105`,
  /** Вторичное действие: стеклянная таблетка. */
  secondary: `${BUTTON_BASE} border border-[var(--h-border)] bg-[var(--h-chip)] text-[var(--h-text)] backdrop-blur-xl hover:bg-[var(--h-raise)]`,
  /** Необратимое действие. */
  danger: `${BUTTON_BASE} bg-red-600 text-white hover:bg-red-700`,
  /** Действие без заливки. */
  ghost: `${BUTTON_BASE} text-[var(--h-sub)] hover:bg-[var(--h-chip)] hover:text-[var(--h-text)]`,
} as const;

export const BUTTON_SIZE = {
  md: "px-5 py-2.5",
  sm: "px-3.5 py-2 text-[13px]",
} as const;

/** Карточка: стеклянная (рамка, блюр, мягкая тень). Внутренний отступ задаёт место использования (обычно p-5). */
export const CARD = "h-glass";

/** Поле ввода, список и текстовая область на стекле. */
export const INPUT_CLASS =
  "w-full rounded-xl border border-[var(--h-border)] bg-[var(--h-chip)] px-3 py-2 text-[var(--h-text)] outline-none placeholder:text-[var(--h-sub)] focus:border-[var(--h-accent)]";
