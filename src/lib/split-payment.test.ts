import { describe, it, expect } from "vitest";
import { validateSplitPayment, orderPaymentAllocation, duesPaymentAllocation, separatePriorDues } from "./split-payment";
import { receiptPaymentLabel } from "./receipt-payment-label";
describe("split payments", () => {
  it("counts prior-dues tender separately exactly once", () => {
    const bill = orderPaymentAllocation({ total_amount: 100, amount_paid: 120, previous_dues_cleared: 20, payment_status: "paid", payment_breakdown: { cash: 50, upi: 50, card: 0 } });
    const dues = duesPaymentAllocation({ previous_dues_cleared: 20, payment_breakdown: { cash: 10, upi: 10, card: 0 } });
    expect(bill.cash + dues.cash).toBe(60); expect(bill.upi + dues.upi).toBe(60);
  });
  it("does not invent a Cash amount for old dues rows", () => expect(duesPaymentAllocation({ previous_dues_cleared: 20 }).cash).toBe(0));
  it("allocates ₹556.50 as ₹200 cash and ₹356.50 UPI", () => expect(validateSplitPayment(556.5, { cash: "200", upi: "356.50", card: "" })).toEqual({ cash: 200, upi: 356.5, card: 0 }));
  it("supports cash and card", () => expect(validateSplitPayment(100, { cash: 40, upi: 0, card: 60 }).card).toBe(60));
  it("supports UPI and card", () => expect(validateSplitPayment(100, { cash: 0, upi: 40, card: 60 }).upi).toBe(40));
  it("supports all three", () => expect(validateSplitPayment(100, { cash: 30, upi: 30, card: 40 }).cash).toBe(30));
  it("uses rounded payable total", () => expect(validateSplitPayment(557, { cash: 200, upi: 357, card: 0 }).upi).toBe(357));
  it.each(["-1", "NaN", "1.001", "1x"])("rejects invalid %s", cash => expect(() => validateSplitPayment(100, { cash, upi: "99", card: "" })).toThrow());
  it.each([98, 101])("rejects under/over payment %s", upi => expect(() => validateSplitPayment(100, { cash: 1, upi, card: 0 })).toThrow());
  it("requires two methods", () => expect(() => validateSplitPayment(100, { cash: 100, upi: 0, card: 0 })).toThrow());
  it("pending order contributes zero", () => expect(orderPaymentAllocation({ total_amount: 100, payment_status: "pending", payment_method: "split", payment_breakdown: { cash: 40, upi: 60, card: 0 } }).cash).toBe(0));
  it("keeps historical single payment", () => expect(orderPaymentAllocation({ total_amount: 100, payment_status: "paid", payment_method: "cash" }).cash).toBe(100));
  it("attributes wallet remainder only", () => expect(orderPaymentAllocation({ total_amount: 100, payment_status: "paid", wallet_paid_amount: 20, payment_breakdown: { cash: 30, upi: 50, card: 0 } })).toEqual({ cash: 30, upi: 50, card: 0, wallet: 20, other: 0 }));
  it("attributes collected portion of a due bill", () => expect(orderPaymentAllocation({ total_amount: 100, payment_status: "partial", amount_paid: 60, payment_breakdown: { cash: 20, upi: 40, card: 0 } }).upi).toBe(40));
  it("separates previous dues without losing paise", () => expect(separatePriorDues({ cash: 60, upi: 60, card: 0 }, 100)).toEqual({ bill: { cash: 50, upi: 50, card: 0 }, previousDues: { cash: 10, upi: 10, card: 0 } }));
  it("shows saved Cash and UPI amounts on receipts", () => expect(receiptPaymentLabel({ payment_method: "split", payment_status: "paid", payment_breakdown: { cash: 200, upi: 356.5, card: 0 } })).toBe("Cash ₹200.00 + UPI ₹356.50"));
  it("shows PENDING before payment is registered", () => expect(receiptPaymentLabel({ payment_method: "cash", payment_status: "pending" })).toBe("PENDING"));
});
