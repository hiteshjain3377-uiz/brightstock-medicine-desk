import { round2 } from "./money";

/** Round only the final payable amount, after all taxes and discounts.
 *  When enabled, any paise always round UP to the next whole number (556.10 -> 557). */
export function roundOffTotal(actual: number, enabled: boolean): number {
  const amount = round2(actual);
  return enabled ? Math.ceil(amount) : amount;
}

export function roundOffAdjustment(actual: number, enabled: boolean): number {
  return round2(roundOffTotal(actual, enabled) - round2(actual));
}