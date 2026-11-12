import { describe, expect, it } from "vitest";
import { shouldRedirectPosTyping } from "./pos-search-keyboard";

const key = { key: "p", ctrlKey: false, metaKey: false, altKey: false, isComposing: false };
describe("POS type-to-search", () => {
  it("redirects letters and digits from non-editing controls", () => {
    expect(shouldRedirectPosTyping(key, false, false)).toBe(true);
    expect(shouldRedirectPosTyping({ ...key, key: "5" }, false, false)).toBe(true);
  });
  it("preserves barcode, price and customer editing", () => {
    expect(shouldRedirectPosTyping(key, true, false)).toBe(false);
  });
  it("preserves modal input and pharmacist reviews", () => {
    expect(shouldRedirectPosTyping(key, false, true)).toBe(false);
  });
  it("preserves shortcuts, navigation and composition", () => {
    for (const override of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { isComposing: true }, { key: "Enter" }, { key: " " }]) {
      expect(shouldRedirectPosTyping({ ...key, ...override }, false, false)).toBe(false);
    }
  });
});