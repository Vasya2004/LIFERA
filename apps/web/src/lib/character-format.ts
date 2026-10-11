import type { Trend } from "./character.ts";

export const TREND_SYMBOL: Record<NonNullable<Trend>, string> = { up: "▲", down: "▼", flat: "=" };

const number = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 });

/** 7586 → «7 586». */
export function formatCount(value: number): string {
  return number.format(Math.round(value));
}

/** Сумма в валюте; для неизвестного кода валюты — число и код. */
export function formatMoney(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat("ru-RU", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
  } catch {
    return `${formatCount(value)} ${currency}`;
  }
}

/**
 * Подпись динамики: «▲ +25 м», «▼ −900», «= без изменений». Пустая, если сравнивать не с чем.
 * format получает модуль изменения.
 */
export function deltaLabel(trend: Trend, delta: number | null, format: (absDelta: number) => string): string {
  if (trend === null || delta === null) return "";
  if (trend === "flat") return "= без изменений";
  return `${TREND_SYMBOL[trend]} ${delta > 0 ? "+" : "−"}${format(Math.abs(delta))}`;
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
