import { posGstPricing } from "./pos-gst-pricing";

/** Null override starts (or resets) a bill using the store's saved price treatment. */
export function resolveBillGstMode(defaultInclusive: boolean, override: boolean | null) {
  return override ?? defaultInclusive;
}

/** Both bill modes apply the applicable rate; exclusive never means GST disabled. */
export function billGstPricing(afterDiscount: number, percent: number, inclusive: boolean) {
  return posGstPricing(true, afterDiscount, percent, inclusive);
}