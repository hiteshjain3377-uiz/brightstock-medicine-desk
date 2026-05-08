// Shared money helpers — keeps every surface (POS, receipt, e-bill) in sync.
export const round2 = (n: number): number => {
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
};

export const fmtMoney = (n: number, symbol = "₹"): string =>
  `${symbol}${round2(n).toFixed(2)}`;

// Compare two money values with 1-paisa tolerance.
export const moneyEquals = (a: number, b: number): boolean =>
  Math.abs(round2(a) - round2(b)) < 0.01;
