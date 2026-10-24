import { describe, it, expect } from "vitest";
import { customerKeyForOrder, resolveDuesKey, customerNameKey } from "./customer-name-key";

describe("name-only customers", () => {
  it("an order with only a name is grouped as a customer", () => {
    expect(customerKeyForOrder(null, "Ravi Kumar")).toBe("name:ravi kumar");
  });
  it("an order with a phone is grouped by phone", () => {
    expect(customerKeyForOrder("9876543210", "Ravi")).toBe("9876543210");
  });
  it("Starter/Local: dues enabled when the name already exists in Customers", () => {
    const known = new Set([customerNameKey("Ravi Kumar")!]);
    expect(resolveDuesKey({ isPro: false, phone: "", name: "  ravi   KUMAR ", knownNameKeys: known })).toBe("name:ravi kumar");
  });
  it("Starter/Local: dues disabled for a name not in Customers", () => {
    expect(resolveDuesKey({ isPro: false, phone: "", name: "New Person", knownNameKeys: new Set() })).toBeNull();
  });
  it("Pro: dues still need a 10-digit phone", () => {
    const known = new Set([customerNameKey("Ravi")!]);
    expect(resolveDuesKey({ isPro: true, phone: "", name: "Ravi", knownNameKeys: known })).toBeNull();
    expect(resolveDuesKey({ isPro: true, phone: "9876543210", name: "", knownNameKeys: known })).toBe("9876543210");
  });
});
