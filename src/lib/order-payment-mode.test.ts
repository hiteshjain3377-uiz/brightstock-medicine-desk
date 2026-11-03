import { describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ from: vi.fn(), online: vi.fn(() => true), storage: vi.fn(() => "cloud"), demo: vi.fn(() => false) }));
vi.mock("@/lib/supabase", () => ({ supabase: { from: mocks.from } }));
vi.mock("@/lib/offline/connectivity", () => ({ isOnlineNow: mocks.online }));
vi.mock("@/lib/storage-mode", () => ({ getStorageModeSync: mocks.storage }));
vi.mock("@/lib/demo-supabase", () => ({ isDemoMode: mocks.demo }));
import { canChangeOrderPaymentMode, changeOrderPaymentMode } from "./order-payment-mode";
import { summarizeCashRegisterSales } from "./report-calculations";
const order = { id: "order-1", payment_method: "upi", payment_status: "paid", status: "completed" };
describe("order payment corrections", () => {
  it("changes UPI to cash with only a payment-method patch and store/order guards", async () => {
    const q = { update: vi.fn(), eq: vi.fn(), select: vi.fn(), maybeSingle: vi.fn(async () => ({ data: { id: order.id, payment_method: "cash" }, error: null })) };
    q.update.mockReturnValue(q); q.eq.mockReturnValue(q); q.select.mockReturnValue(q); mocks.from.mockReturnValue(q);
    await expect(changeOrderPaymentMode("store-1", order, "cash")).resolves.toBe("cash");
    expect(q.update).toHaveBeenCalledWith({ payment_method: "cash" });
    expect(q.eq).toHaveBeenCalledWith("store_id", "store-1");
    expect(q.eq).toHaveBeenCalledWith("id", "order-1");
    expect(q.eq).toHaveBeenCalledWith("payment_method", "upi");
  });
  it("reclassifies UPI sales as cash without changing the bill total", () => {
    const before = summarizeCashRegisterSales([{ ...order, total_amount: 5900 }]).summary;
    const after = summarizeCashRegisterSales([{ ...order, total_amount: 5900, payment_method: "cash" }]).summary;
    expect(before.upiSales).toBe(5900); expect(after.upiSales).toBe(0);
    expect(after.cashSales).toBe(5900); expect(after.totalSales).toBe(before.totalSales);
  });
  it("does not relabel wallet debits or unpaid/deleted orders", () => {
    expect(canChangeOrderPaymentMode({ ...order, payment_method: "wallet" })).toBe(false);
    expect(canChangeOrderPaymentMode({ ...order, payment_status: "due" })).toBe(false);
    expect(canChangeOrderPaymentMode({ ...order, status: "deleted" })).toBe(false);
  });
});