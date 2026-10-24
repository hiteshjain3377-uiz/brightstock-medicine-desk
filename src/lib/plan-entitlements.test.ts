import { describe, it, expect } from "vitest";
import { hasPlanFeature, getCounterLimit, getPermittedCounters, resolveSubscriptionTier } from "./plan-entitlements";

describe("homepage plan entitlements", () => {
  for (const feature of ["Cash Counters (Multiple)", "Counter & Staff Performance Analytics", "Advanced Customer Insights", "Customer Lifetime Value Tracking"]) {
    it(`${feature} is Pro only`, () => {
      expect(hasPlanFeature("pro", feature)).toBe(true);
      expect(hasPlanFeature("starter", feature)).toBe(false);
      expect(hasPlanFeature("local", feature)).toBe(false);
    });
  }
  for (const feature of ["Multi-Store Management", "Cash Counter (1 Counter)", "Store Manager App"]) {
    it(`${feature} is excluded from Local`, () => {
      expect(hasPlanFeature("local", feature)).toBe(false);
      expect(hasPlanFeature("starter", feature)).toBe(true);
      expect(hasPlanFeature("pro", feature)).toBe(true);
    });
  }
  it("allows zero Local, one Starter and multiple Pro counters", () => {
    expect(getCounterLimit("local")).toBe(0);
    expect(getCounterLimit("starter")).toBe(1);
    expect(getCounterLimit("pro")).toBe(Infinity);
  });
  it("keeps only the earliest active counter available after downgrade to Starter", () => {
    const counters = [
      { id: "b", created_at: "2026-10-24", is_active: true },
      { id: "inactive", created_at: "2026-10-20", is_active: false },
      { id: "a", created_at: "2026-10-24", is_active: true },
    ];
    expect(getPermittedCounters(counters, getCounterLimit("starter")).map(c => c.id)).toEqual(["a"]);
    expect(getPermittedCounters(counters, getCounterLimit("local"))).toEqual([]);
    expect(getPermittedCounters(counters, getCounterLimit("pro")).map(c => c.id)).toEqual(["a", "b"]);
  });
  it("retains common retail features on Local", () => {
    expect(hasPlanFeature("local", "Bargain Price")).toBe(true);
    expect(hasPlanFeature("local", "Item-level GST")).toBe(true);
  });
  it("does not unlock paid add-ons through the main plan", () => {
    expect(hasPlanFeature("pro", "WhatsApp Bill Sharing")).toBe(false);
  });
  it("fails closed without a verified active subscription", () => {
    expect(resolveSubscriptionTier([])).toBe(null);
    expect(hasPlanFeature(null, "Store Manager App")).toBe(false);
  });
  it("ignores pending, expired and future subscriptions", () => {
    const now = Date.parse("2026-10-24T16:12:00Z");
    expect(resolveSubscriptionTier([
      { plan_type: "pro_12", payment_status: "pending" },
      { plan_type: "pro_12", payment_status: "paid", end_date: "2026-10-24T16:12:00Z" },
      { plan_type: "pro_12", payment_status: "paid", start_date: "2026-10-25T00:00:00Z" },
      { plan_type: "starter_3", payment_status: "completed" },
    ], now)).toBe("starter");
  });
  it("resolves stored Local markers instead of granting Starter features", () => {
    expect(resolveSubscriptionTier([{ plan_type: "starter_3", upi_transaction_id: "LOCAL_PLAN:local_3", payment_status: "paid" }])).toBe("local");
  });
});