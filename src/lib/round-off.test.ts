import { describe, expect, it } from "vitest";
import { roundOffTotal, roundOffAdjustment } from "./round-off";
import { displayTaxableValue, displayRoundOff } from "./order-math";

describe("optional final-total rounding", () => {
  it("keeps the actual screenshot total when off", () => expect(roundOffTotal(556.50, false)).toBe(556.50));
  it("rounds fifty paise up when on", () => expect(roundOffTotal(556.50, true)).toBe(557));
  it("rounds below fifty paise up to the next rupee when on", () => {
    expect(roundOffTotal(556.49, true)).toBe(557);
    expect(roundOffTotal(556.01, true)).toBe(557);
    expect(roundOffAdjustment(556.10, true)).toBe(0.90);
  });
  it("reads saved rounded-up totals", () => expect(displayRoundOff(530, 26.10, 557)).toBe(0.90));
  it("preserves whole and zero totals", () => { expect(roundOffTotal(556, true)).toBe(556); expect(roundOffTotal(0, true)).toBe(0); });
  it("retains GST-inclusive taxable value after rounding", () => {
    expect(displayTaxableValue(118.50, 18.08, 119)).toBe(100.42);
    expect(displayRoundOff(118.50, 18.08, 119)).toBe(0.50);
  });
  it("reads round-off from saved exclusive totals without using today's switch", () => {
    expect(displayTaxableValue(530, 26.50, 557)).toBe(530);
    expect(displayRoundOff(530, 26.50, 557)).toBe(0.50);
    expect(displayRoundOff(530, 26.50, 556.50)).toBe(0);
  });
  it("applies after tax without changing the tax amount", () => {
    const subtotal = 530, gst = 26.50;
    expect(roundOffTotal(subtotal + gst, true)).toBe(557);
    expect(roundOffAdjustment(subtotal + gst, true)).toBe(0.50);
    expect(roundOffAdjustment(subtotal + gst, false)).toBe(0);
  });
});