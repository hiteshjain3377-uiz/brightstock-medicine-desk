import { describe, expect, it } from "vitest";
import { canSaveCheckoutOffline } from "./checkout-policy";
const bill = { paymentMethod: "cash", clearsDues: 0, membershipSale: false, membershipDiscount: 0, stampDiscount: 0 };
describe("offline payment safety", () => {
  it.each(["cash", "upi", "card"])("allows %s without live customer ledgers", paymentMethod => {
    expect(canSaveCheckoutOffline({ ...bill, paymentMethod })).toBe(true);
  });
  it.each(["due", "wallet"])("never queues %s as if its ledger was updated", paymentMethod => {
    expect(canSaveCheckoutOffline({ ...bill, paymentMethod })).toBe(false);
  });
  it("does not clear existing dues without a connection", () => expect(canSaveCheckoutOffline({ ...bill, clearsDues: 100 })).toBe(false));
  it("does not sell a membership without activating it", () => expect(canSaveCheckoutOffline({ ...bill, membershipSale: true })).toBe(false));
  it("does not use a live membership discount offline", () => expect(canSaveCheckoutOffline({ ...bill, membershipDiscount: 10 })).toBe(false));
  it("does not redeem a stamp reward offline", () => expect(canSaveCheckoutOffline({ ...bill, stampDiscount: 20 })).toBe(false));
});