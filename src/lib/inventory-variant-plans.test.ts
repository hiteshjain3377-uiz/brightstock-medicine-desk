import { describe, expect, it } from "vitest";
import { canUseInventoryVariants, canPurchaseStoreAddons } from "./subscription-plans";
import { hasPlanFeature } from "./plan-entitlements";

describe("inventory variant plan access", () => {
  it("allows Starter stock-tracked variants", () => {
    expect(canUseInventoryVariants("starter")).toBe(true);
    expect(hasPlanFeature("starter", "Inventory Variants (Size, Colour, Weight)")).toBe(true);
  });
  it("preserves Pro variant access", () => {
    expect(canUseInventoryVariants("pro")).toBe(true);
  });
  it("leaves Local stock-tracked variant access unchanged", () => {
    expect(canUseInventoryVariants("local")).toBe(false);
    expect(hasPlanFeature("local", "Inventory Variants (Size, Colour, Weight)")).toBe(false);
  });
  it("does not grant access without an active entitlement", () => {
    expect(canUseInventoryVariants(null)).toBe(false);
  });
});

describe("store add-on purchases and renewals", () => {
  it("allows purchases on verified Pro only", () => {
    expect(canPurchaseStoreAddons("pro", false)).toBe(true);
  });
  it("blocks Starter purchases", () => {
    expect(canPurchaseStoreAddons("starter", false)).toBe(false);
  });
  it("blocks Local purchases", () => {
    expect(canPurchaseStoreAddons("local", false)).toBe(false);
  });
  it("blocks purchases until the entitlement has loaded", () => {
    expect(canPurchaseStoreAddons("pro", true)).toBe(false);
    expect(canPurchaseStoreAddons(null, false)).toBe(false);
  });
});