import { round2 } from "./money";

/** Round only the final payable amount, after all taxes and discounts. */
export function roundOffTotal(actual: number, enabled: boolean): number {
  const amount = round2(actual);
  return enabled ? Math.round(amount) : amount;
}

export function roundOffAdjustment(actual: number, enabled: boolean): number {
  return round2(roundOffTotal(actual, enabled) - round2(actual));
}