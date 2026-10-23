import { describe, expect, it } from "vitest";
import { findSettingsModuleKnowledge } from "./settings-module-knowledge";

describe("settings guidance topic routing", () => {
  it.each([
    ["How do I remove a logged-in device?", "logged-in-devices"],
    ["What is Bargain Price?", "bargain-price"],
    ["How do prices include GST?", "gst-pricing"],
    ["Connect a Bluetooth printer", "bluetooth-printer"],
    ["Set up Built-in POS Printer (RawBT)", "rawbt-printer"],
    ["Why skip the Order Receipt Pop-up?", "receipt-popup"],
    ["Show Payment QR on Bill", "payment-qr-bill"],
  ])("routes %s to its specific module", (question, id) => {
    expect(findSettingsModuleKnowledge(question)?.id).toBe(id);
  });
  it("leaves ordinary sales questions with the existing assistant", () => {
    expect(findSettingsModuleKnowledge("Show today's orders")).toBeUndefined();
  });
});