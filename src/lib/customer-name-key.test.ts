import { describe, it, expect } from "vitest";
import { customerKeyForOrder, resolveDuesKey, customerNameKey, customerSuggestionsFromOrders, matchingCustomerNames } from "./customer-name-key";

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

describe("customer name suggestions", () => {
  const customers = customerSuggestionsFromOrders([
    { customer_name: "Ravi Kumar", customer_phone: null },
    { customer_name: " ravi   kumar ", customer_phone: null },
    { customer_name: "Ramesh", customer_phone: null },
    { customer_name: "Kiran Ravi", customer_phone: "9876543210" },
    { customer_name: null, customer_phone: "9876543211" },
  ]);
  it("includes and deduplicates saved name-only customers", () => {
    expect(customers.map(c => c.name)).toEqual(["Kiran Ravi", "Ramesh", "ravi kumar"]);
  });
  it("waits for two letters", () => {
    expect(matchingCustomerNames(customers, "R")).toEqual([]);
    expect(matchingCustomerNames(customers, "")).toEqual([]);
  });
  it("matches starting letters case-insensitively, not middle-of-name text", () => {
    expect(matchingCustomerNames(customers, " RA ").map(c => c.name)).toEqual(["Ramesh", "ravi kumar"]);
  });
  it("returns every matching name without a five-result limit", () => {
    const names = Array.from({ length: 8 }, (_, i) => ({ name: `Ravi ${i}`, phone: "" }));
    expect(matchingCustomerNames(names, "Ra")).toHaveLength(8);
  });
});
