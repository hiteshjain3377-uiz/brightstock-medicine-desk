import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), online: vi.fn(() => true), demo: vi.fn(() => true), mode: vi.fn(() => "cloud") }));
vi.mock("@/lib/supabase", () => ({ supabase: { from: mocks.from, rpc: mocks.rpc } }));
vi.mock("@/lib/demo-supabase", () => ({ isDemoMode: mocks.demo }));
vi.mock("@/lib/storage-mode", () => ({ getStorageModeSync: mocks.mode }));
vi.mock("@/lib/offline/connectivity", () => ({ isOnlineNow: mocks.online }));
import { requireSplitPaymentSupport, settleSplitPayment, settleSplitDue } from "./split-payment-service";
const order = { id: "o1", store_id: "s1", total_amount: 556.5, payment_status: "pending", status: "accepted" };
const allocation = { cash: 200, upi: 356.5, card: 0 };
function query(result: any) {
  const q: any = { select: vi.fn(), eq: vi.fn(), is: vi.fn(), update: vi.fn(), limit: vi.fn(), maybeSingle: vi.fn(async () => result) };
  for (const key of ["select", "eq", "is", "update"]) q[key].mockReturnValue(q);
  q.limit.mockResolvedValue(result);
  return q;
}
beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); mocks.demo.mockReturnValue(true); mocks.online.mockReturnValue(true); mocks.mode.mockReturnValue("cloud"); });
describe("guarded split settlement", () => {
  it("records ₹60 split and ₹40 dues through one transaction", async () => {
    mocks.demo.mockReturnValue(false);
    mocks.from.mockReturnValue(query({ error: null })); mocks.rpc.mockResolvedValue({ data: { status: "ok" } });
    await expect(settleSplitDue("s1", "o1", 100, 40, { cash: 20, upi: 40, card: 0 }, "Customer", "9876543210", "Counter A")).resolves.toBe(true);
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("collect_medico_split_due", { _store_id: "s1", _order_id: "o1", _expected_total: 100, _due_amount: 40, _parts: { cash: 20, upi: 40, card: 0 }, _customer_name: "Customer", _customer_phone: "9876543210", _counter_name: "Counter A" });
  });
  it("never falls back to non-atomic dues writes on unavailable setup", async () => {
    mocks.demo.mockReturnValue(false); mocks.from.mockReturnValue(query({ error: null })); mocks.rpc.mockResolvedValue({ error: { code: "42883" } });
    await expect(settleSplitDue("s1", "o1", 100, 40, { cash: 20, upi: 40, card: 0 }, "Customer", "9876543210", null)).rejects.toThrow("could not be saved");
  });
  it("saves all portions and payment state in one scoped conditional update", async () => {
    const read = query({ data: order }); const write = query({ data: { ...order, payment_status: "paid", payment_breakdown: allocation } });
    mocks.from.mockReturnValueOnce(read).mockReturnValueOnce(write);
    await settleSplitPayment("s1", "o1", 556.5, allocation, "Counter A");
    expect(write.update).toHaveBeenCalledExactlyOnceWith({ payment_method: "split", payment_breakdown: allocation, payment_status: "paid", amount_paid: 556.5, wallet_paid_amount: 0, due_amount: 0, counter_name: "Counter A" });
    expect(write.eq.mock.calls).toEqual([["store_id", "s1"], ["id", "o1"], ["total_amount", 556.5], ["status", "accepted"], ["payment_status", "pending"]]);
  });
  it("rejects an already paid order before writing", async () => { const read = query({ data: { ...order, payment_status: "paid" } }); mocks.from.mockReturnValue(read); await expect(settleSplitPayment("s1", "o1", 556.5, allocation, null)).rejects.toThrow("already settled"); expect(read.update).not.toHaveBeenCalled(); });
  it("rejects a changed bill total before writing", async () => { const read = query({ data: { ...order, total_amount: 557 } }); mocks.from.mockReturnValue(read); await expect(settleSplitPayment("s1", "o1", 556.5, allocation, null)).rejects.toThrow("bill total changed"); expect(read.update).not.toHaveBeenCalled(); });
  it("does not claim success when another cashier wins", async () => { mocks.from.mockReturnValueOnce(query({ data: order })).mockReturnValueOnce(query({ data: null })); await expect(settleSplitPayment("s1", "o1", 556.5, allocation, null)).rejects.toThrow("already collected"); });
  it("fails closed on a missing host column", async () => { mocks.demo.mockReturnValue(false); mocks.from.mockReturnValue(query({ error: { code: "42703" } })); await expect(requireSplitPaymentSupport("s1")).rejects.toThrow("setup"); expect(localStorage.getItem("medico:split-payments-ready:s1")).toBeNull(); });
  it("allows offline POS setup only after verified host support", async () => { mocks.demo.mockReturnValue(false); mocks.online.mockReturnValue(false); await expect(requireSplitPaymentSupport("s1")).rejects.toThrow("Connect once"); localStorage.setItem("medico:split-payments-ready:s1", "yes"); await expect(requireSplitPaymentSupport("s1")).resolves.toBeUndefined(); });
  it("does not collect pending cloud payments offline", async () => { mocks.demo.mockReturnValue(false); mocks.online.mockReturnValue(false); localStorage.setItem("medico:split-payments-ready:s1", "yes"); await expect(settleSplitPayment("s1", "o1", 556.5, allocation, null)).rejects.toThrow("Connect to the internet"); expect(mocks.from).not.toHaveBeenCalled(); });
});
