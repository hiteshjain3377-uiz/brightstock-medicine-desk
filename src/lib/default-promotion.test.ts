import { describe, expect, it } from "vitest";
import { defaultPromotionDiscount, promotionDiscount, readDefaultPromotionSnapshot, isValidPromotionValue } from "./default-promotion";

describe("default promotion rules", () => {
  it("allows fixed-amount promo codes above 100", () => {
    expect(isValidPromotionValue("flat", 500)).toBe(true);
    expect(promotionDiscount(2000, "flat", 500)).toBe(500);
  });
  it("allows percentage promo codes up to 100 and rejects invalid values", () => {
    expect(isValidPromotionValue("percentage", 10)).toBe(true);
    expect(promotionDiscount(2000, "percentage", 10)).toBe(200);
    expect(isValidPromotionValue("percentage", 101)).toBe(false);
    expect(isValidPromotionValue("flat", 0)).toBe(false);
    expect(isValidPromotionValue("flat", Infinity)).toBe(false);
  });
  it("applies a fixed amount to every new order regardless of subtotal", () => {
    const config = { is_active: true, discount_type: "flat", discount_value: 100 };
    expect(defaultPromotionDiscount(1000, config)).toBe(100);
    expect(defaultPromotionDiscount(2000, config)).toBe(100);
  });
  it("applies a percentage of each order base", () => {
    const config = { is_active: true, discount_type: "percentage", discount_value: 10 };
    expect(defaultPromotionDiscount(1000, config)).toBe(100);
    expect(defaultPromotionDiscount(2000, config)).toBe(200);
  });
  it("does not apply disabled or missing default promotions", () => {
    expect(defaultPromotionDiscount(1000, null)).toBe(0);
    expect(defaultPromotionDiscount(1000, { is_active: false, discount_type: "flat", discount_value: 100 })).toBe(0);
  });
  it("caps discounts at the remaining order value", () => {
    expect(promotionDiscount(50, "flat", 100)).toBe(50);
    expect(promotionDiscount(50, "percentage", 150)).toBe(50);
  });
  it("keeps a fixed default fixed when an order is edited", () => {
    const snapshot = readDefaultPromotionSnapshot("Default ₹100.00 + DIWALI");
    expect(snapshot).toEqual({ type: "flat", value: 100 });
    expect(promotionDiscount(2000, snapshot?.type || "", snapshot?.value || 0)).toBe(100);
  });
  it("retains the original default percentage in order snapshots", () => {
    expect(readDefaultPromotionSnapshot("Default 10% + DIWALI")).toEqual({ type: "percentage", value: 10 });
    expect(readDefaultPromotionSnapshot("DIWALI")).toBeNull();
  });
  it("applies an entered promo after the default without replacing it", () => {
    const automatic = promotionDiscount(1000, "flat", 100);
    expect(automatic + promotionDiscount(1000 - automatic, "percentage", 10)).toBe(190);
  });
});