import { describe, expect, it } from "vitest";
import { collectedForRefund, duesToReverse, deletionBlockReason } from "./order-deletion";
import { canPerformDeletionAction } from "./order-deletion-access";

describe("order deletion rules", () => {
  it("retains a paid bill as refund owed", () => expect(collectedForRefund({ id: "paid", total_amount: 120, payment_status: "paid" })).toBe(120));
  it("refunds only collected partial payment", () => expect(collectedForRefund({ id: "partial", total_amount: 120, amount_paid: 45, payment_status: "partial" })).toBe(45));
  it("does not refund unpaid dues", () => expect(collectedForRefund({ id: "due", total_amount: 120, payment_status: "due" })).toBe(0));
  it("caps partial refund at the bill total", () => expect(collectedForRefund({ id: "partial", total_amount: 120, amount_paid: 200, payment_status: "partial" })).toBe(120));
  it("reverses only the outstanding dues", () => expect(duesToReverse({ id: "partial", total_amount: 120, amount_paid: 45, due_amount: 75, payment_status: "partial" })).toBe(75));
  it.each([null, 0, -10])("falls back to outstanding bill dues when due_amount is %s", due_amount => {
    expect(duesToReverse({ id: "partial", total_amount: 120, amount_paid: 45, due_amount, payment_status: "partial" })).toBe(75);
    expect(duesToReverse({ id: "due", total_amount: 120, due_amount, payment_status: "due" })).toBe(120);
  });
  it("blocks duplicate pending requests", () => expect(deletionBlockReason({ id: "one", status: "completed" }, [{ order_id: "one", status: "pending" }])).not.toBeNull());
  it("blocks already deleted bills", () => expect(deletionBlockReason({ id: "one", status: "deleted" }, [])).not.toBeNull());
  it("does not give counters approval or direct deletion", () => { expect(canPerformDeletionAction("counter", "approve")).toBe(false); expect(canPerformDeletionAction("counter", "delete")).toBe(false); });
  it("allows counters to request but not decide", () => expect(canPerformDeletionAction("counter", "request")).toBe(true));
  it("allows admin decisions", () => expect(canPerformDeletionAction("admin", "approve")).toBe(true));
});