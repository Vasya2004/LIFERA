// Расчёты для страниц «Капитала»: суммы по валютам, накопленная линия движений, результат по активам.
// Только арифметика над уже загруженными строками; деньги наружу (ИИ) не отдаются.

export type AccountLike = { id: string; currency: string; balance: number };
export type HoldingLike = { currency: string; quantity: number; purchase_price: number; current_price: number };
export type MovementLike = { account_id: string; type: string; amount: number; occurred_at?: string };

export type CurrencyRow = { currency: string; cash: number; portfolio: number; total: number };

/** Капитал по каждой валюте отдельно: счета + портфель. Валюты не складываются между собой. */
export function currencyTotals(accounts: readonly AccountLike[], holdings: readonly HoldingLike[]): CurrencyRow[] {
  const totals = new Map<string, { cash: number; portfolio: number }>();
  const entry = (currency: string) => {
    const found = totals.get(currency) ?? { cash: 0, portfolio: 0 };
    totals.set(currency, found);
    return found;
  };
  for (const account of accounts) entry(account.currency).cash += account.balance;
  for (const holding of holdings) entry(holding.currency).portfolio += holding.quantity * holding.current_price;
  return [...totals.entries()].map(([currency, { cash, portfolio }]) => ({ currency, cash, portfolio, total: cash + portfolio }));
}

/** Накопленная сумма пополнений и снятий по порядку движений. */
export function cumulativeSeries(movements: readonly MovementLike[]): number[] {
  let running = 0;
  return movements.map((m) => {
    running += m.type === "deposit" ? m.amount : -m.amount;
    return running;
  });
}

/** Движения, сгруппированные по валюте их счёта (нет счёта в списке — RUB, как и раньше). */
export function movementsByCurrency<T extends MovementLike>(movements: readonly T[], accounts: readonly AccountLike[]): Map<string, T[]> {
  const result = new Map<string, T[]>();
  for (const movement of movements) {
    const currency = accounts.find((a) => a.id === movement.account_id)?.currency ?? "RUB";
    result.set(currency, [...(result.get(currency) ?? []), movement]);
  }
  return result;
}

export type HoldingMetrics = { value: number; cost: number; pnl: number; pnlPct: number };

export function holdingMetrics(holding: HoldingLike): HoldingMetrics {
  const value = holding.quantity * holding.current_price;
  const cost = holding.quantity * holding.purchase_price;
  const pnl = value - cost;
  return { value, cost, pnl, pnlPct: cost > 0 ? (pnl / cost) * 100 : 0 };
}

export type PortfolioRow = { currency: string; value: number; pnl: number; pnlPct: number };

/** Стоимость портфеля и результат по каждой валюте. */
export function portfolioSummary(holdings: readonly HoldingLike[]): PortfolioRow[] {
  const sums = new Map<string, { value: number; cost: number }>();
  for (const holding of holdings) {
    const { value, cost } = holdingMetrics(holding);
    const found = sums.get(holding.currency) ?? { value: 0, cost: 0 };
    found.value += value;
    found.cost += cost;
    sums.set(holding.currency, found);
  }
  return [...sums.entries()].map(([currency, { value, cost }]) => ({
    currency,
    value,
    pnl: value - cost,
    pnlPct: cost > 0 ? ((value - cost) / cost) * 100 : 0,
  }));
}

/** Сумма в валюте с копейками; для неизвестного кода валюты число и код. */
export function formatMoney(amount: number, currency: string | null | undefined): string {
  const code = currency ?? "RUB";
  try {
    return new Intl.NumberFormat("ru-RU", { style: "currency", currency: code, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 }).format(amount)} ${code}`;
  }
}

/** Со знаком: +1 200 ₽ и −300 ₽. */
export function formatSigned(amount: number, currency: string): string {
  return `${amount > 0 ? "+" : amount < 0 ? "−" : ""}${formatMoney(Math.abs(amount), currency)}`;
}
