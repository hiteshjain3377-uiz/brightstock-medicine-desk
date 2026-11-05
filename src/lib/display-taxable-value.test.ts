import { describe, expect, it } from "vitest";
import { displayTaxableValue } from "./order-math";

describe("saved bill taxable value", () => {
  it("extracts included GST from the saved total", () => {
    expect(displayTaxableValue(54, 2.58, 54)).toBe(51.42);
  });
  it("keeps exclusive taxable value unchanged", () => {
    expect(displayTaxableValue(54, 2.7, 56.7)).toBe(54);
  });
  it("leaves GST-off bills unchanged", () => {
    expect(displayTaxableValue(54, 0, 54)).toBe(54);
  });
  it("accounts for a separately saved item tax", () => {
    expect(displayTaxableValue(118, 18, 123, 5)).toBe(100);
  });
});