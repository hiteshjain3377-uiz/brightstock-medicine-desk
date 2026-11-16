import { describe, it, expect } from "vitest";
import { renderReminder, ensureSingleDefault, DEFAULT_TEMPLATES } from "./reminder-templates";

describe("renderReminder", () => {
  it("fills customer placeholders and stamps left", () => {
    const out = renderReminder("Hi {customer_name}, {stamps}/{stamps_required}, {stamps_left} left at {store_name}", [], {
      customer_name: "Samprity", store_name: "PUNJABI GHAR", stamps: 2, stamps_required: 5,
    });
    expect(out).toBe("Hi Samprity, 2/5, 3 left at PUNJABI GHAR");
  });
  it("leaves missing values blank", () => {
    expect(renderReminder("Dues: {dues_amount}.", [], {})).toBe("Dues: .");
  });
  it("appends labelled links and skips empty ones", () => {
    const out = renderReminder("Hello", [{ label: "Review us", url: "https://g.page/x" }, { label: "Empty", url: " " }], {});
    expect(out).toBe("Hello\n\nReview us: https://g.page/x");
  });
  it("keeps exactly one default", () => {
    const list = ensureSingleDefault(DEFAULT_TEMPLATES.map((t) => ({ ...t, is_default: true })));
    expect(list.filter((t) => t.is_default)).toHaveLength(1);
  });
});
