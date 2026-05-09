// Shared money helpers — keeps every surface (POS, receipt, e-bill) in sync.
const toFixedScale = (n: number, places = 8) => Number(n).toFixed(places);

export const round2 = (n: number): number => {
  if (!Number.isFinite(n)) return 0;
  const sign = n < 0 ? -1 : 1;
  const [whole, fraction = ""] = toFixedScale(Math.abs(n)).split(".");
  const cents = Number(whole) * 100 + Number(fraction.slice(0, 2).padEnd(2, "0"));
  const shouldRoundUp = Number(fraction[2] || 0) >= 5;
  return sign * ((cents + (shouldRoundUp ? 1 : 0)) / 100);
};

export const ceil2 = (n: number): number => {
  if (!Number.isFinite(n)) return 0;
  const sign = n < 0 ? -1 : 1;
  const [whole, fraction = ""] = toFixedScale(Math.abs(n)).split(".");
  const cents = Number(whole) * 100 + Number(fraction.slice(0, 2).padEnd(2, "0"));
  const hasMorePaisa = /[1-9]/.test(fraction.slice(2));
  return sign * ((cents + (hasMorePaisa ? 1 : 0)) / 100);
};

export const fmtMoney = (n: number, symbol = "₹"): string =>
  `${symbol}${round2(n).toFixed(2)}`;

// Compare two money values with 1-paisa tolerance.
export const moneyEquals = (a: number, b: number): boolean =>
  Math.abs(round2(a) - round2(b)) < 0.01;
