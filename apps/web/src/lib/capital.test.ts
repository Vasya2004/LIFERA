import { describe, expect, it } from "vitest";
import { cumulativeSeries, currencyTotals, formatSigned, holdingMetrics, movementsByCurrency, portfolioSummary } from "./capital";

const accounts = [
  { id: "a", currency: "RUB", balance: 50000 },
  { id: "b", currency: "USD", balance: 1800 },
];
const holdings = [
  { currency: "RUB", quantity: 10, purchase_price: 278, current_price: 320 },
  { currency: "USD", quantity: 2, purchase_price: 100, current_price: 85 },
];

describe("капитал", () => {
  it("считает суммы по каждой валюте отдельно", () => {
    expect(currencyTotals(accounts, holdings)).toEqual([
      { currency: "RUB", cash: 50000, portfolio: 3200, total: 53200 },
      { currency: "USD", cash: 1800, portfolio: 170, total: 1970 },
    ]);
  });

  it("накапливает пополнения и снятия", () => {
    expect(cumulativeSeries([
      { account_id: "a", type: "deposit", amount: 100 },
      { account_id: "a", type: "withdrawal", amount: 30 },
      { account_id: "a", type: "deposit", amount: 10 },
    ])).toEqual([100, 70, 80]);
  });

  it("группирует движения по валюте счёта, неизвестный счёт — RUB", () => {
    const grouped = movementsByCurrency(
      [
        { account_id: "b", type: "deposit", amount: 5 },
        { account_id: "x", type: "deposit", amount: 7 },
      ],
      accounts,
    );
    expect(grouped.get("USD")).toHaveLength(1);
    expect(grouped.get("RUB")).toHaveLength(1);
  });

  it("считает результат актива и портфеля", () => {
    expect(holdingMetrics(holdings[0])).toEqual({ value: 3200, cost: 2780, pnl: 420, pnlPct: (420 / 2780) * 100 });
    expect(holdingMetrics({ currency: "RUB", quantity: 1, purchase_price: 0, current_price: 5 }).pnlPct).toBe(0);
    const summary = portfolioSummary(holdings);
    expect(summary.find((r) => r.currency === "USD")).toMatchObject({ value: 170, pnl: -30 });
  });

  it("форматирует сумму со знаком", () => {
    expect(formatSigned(-12000, "RUB")).toContain("−");
    expect(formatSigned(500, "RUB").startsWith("+")).toBe(true);
    expect(formatSigned(0, "RUB").startsWith("+")).toBe(false);
  });
});
