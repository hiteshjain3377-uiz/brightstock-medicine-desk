import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/integrations/supabase/client", () => {
  return {
    supabase: { rpc: vi.fn() },
  };
});

import * as supabaseClient from "@/integrations/supabase/client";
import {
  revertStampForRejectedOrder,
  shouldRevertStampOnTransition,
} from "./stamp-revert";

describe("shouldRevertStampOnTransition", () => {
  const base = { customerPhone: "9999999999", storeId: "store-1" };

  it("returns true on pending -> rejected", () => {
    expect(
      shouldRevertStampOnTransition({ ...base, prevStatus: "pending", nextStatus: "rejected" })
    ).toBe(true);
  });

  it("returns true on accepted -> rejected", () => {
    expect(
      shouldRevertStampOnTransition({ ...base, prevStatus: "accepted", nextStatus: "rejected" })
    ).toBe(true);
  });

  it("returns false on rejected -> rejected (idempotency guard)", () => {
    expect(
      shouldRevertStampOnTransition({ ...base, prevStatus: "rejected", nextStatus: "rejected" })
    ).toBe(false);
  });

  it("returns false when nextStatus is not rejected", () => {
    expect(
      shouldRevertStampOnTransition({ ...base, prevStatus: "pending", nextStatus: "completed" })
    ).toBe(false);
  });

  it("returns false when customerPhone or storeId is missing", () => {
    expect(
      shouldRevertStampOnTransition({
        storeId: "s",
        prevStatus: "pending",
        nextStatus: "rejected",
        customerPhone: null,
      })
    ).toBe(false);
    expect(
      shouldRevertStampOnTransition({
        storeId: null,
        prevStatus: "pending",
        nextStatus: "rejected",
        customerPhone: "1",
      })
    ).toBe(false);
  });
});

describe("revertStampForRejectedOrder (mocked RPC)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 'reverted' with new counters on a fresh rejection", async () => {
    (supabaseClient as any).supabase.rpc = vi.fn().mockResolvedValue({
      data: {
        status: "reverted",
        previous_stamps: 3,
        previous_total_earned: 3,
        stamps: 2,
        total_earned: 2,
      },
      error: null,
    });

    const result = await revertStampForRejectedOrder({
      storeId: "store-1",
      customerPhone: "9999999999",
    });

    expect((supabaseClient as any).supabase.rpc).toHaveBeenCalledWith(
      "revert_customer_stamp",
      { _store_id: "store-1", _customer_phone: "9999999999", _order_id: null }
    );
    expect(result.status).toBe("reverted");
    expect(result.stamps).toBe(2);
    expect(result.total_earned).toBe(2);
  });

  it("returns 'no_row' when no stamp record exists", async () => {
    (supabaseClient as any).supabase.rpc = vi.fn().mockResolvedValue({
      data: { status: "no_row" },
      error: null,
    });

    const result = await revertStampForRejectedOrder({
      storeId: "store-1",
      customerPhone: "9999999999",
    });

    expect(result.status).toBe("no_row");
  });

  it("returns 'already_zero' when stamps and total_earned are 0", async () => {
    (supabaseClient as any).supabase.rpc = vi.fn().mockResolvedValue({
      data: { status: "already_zero", stamps: 0, total_earned: 0 },
      error: null,
    });

    const result = await revertStampForRejectedOrder({
      storeId: "store-1",
      customerPhone: "9999999999",
    });

    expect(result.status).toBe("already_zero");
  });

  it("returns 'invalid_input' without calling RPC when args missing", async () => {
    const rpc = vi.fn();
    (supabaseClient as any).supabase.rpc = rpc;

    const r1 = await revertStampForRejectedOrder({ storeId: "", customerPhone: "1" });
    const r2 = await revertStampForRejectedOrder({
      storeId: "s",
      customerPhone: null,
    });

    expect(r1.status).toBe("invalid_input");
    expect(r2.status).toBe("invalid_input");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("returns 'error' when RPC fails", async () => {
    (supabaseClient as any).supabase.rpc = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "boom" },
    });

    const result = await revertStampForRejectedOrder({
      storeId: "store-1",
      customerPhone: "9999999999",
    });

    expect(result.status).toBe("error");
  });
});

/**
 * Contract test: simulates the EXACT guarded code path used by both
 * OrderManagement.updateOrderStatus and CounterOrdersTab.handleRejectOrder.
 */
describe("reject-order call site contract", () => {
  beforeEach(() => vi.clearAllMocks());

  it("invokes RPC exactly once per real pending->rejected transition", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: { status: "reverted", stamps: 3, total_earned: 3 },
      error: null,
    });
    (supabaseClient as any).supabase.rpc = rpc;

    const order = { status: "pending", customer_phone: "9999999999" };
    const storeId = "store-1";

    const guardedRevert = async () => {
      if (
        shouldRevertStampOnTransition({
          prevStatus: order.status,
          nextStatus: "rejected",
          customerPhone: order.customer_phone,
          storeId,
        })
      ) {
        await revertStampForRejectedOrder({
          storeId,
          customerPhone: order.customer_phone!,
        });
      }
    };

    await guardedRevert();
    order.status = "rejected"; // component updates local state
    await guardedRevert(); // second click — should be a no-op

    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("does not call RPC for walk-in orders (no customer_phone)", async () => {
    const rpc = vi.fn();
    (supabaseClient as any).supabase.rpc = rpc;

    const order = { status: "pending", customer_phone: null as string | null };
    const storeId = "store-1";

    if (
      shouldRevertStampOnTransition({
        prevStatus: order.status,
        nextStatus: "rejected",
        customerPhone: order.customer_phone,
        storeId,
      })
    ) {
      await revertStampForRejectedOrder({
        storeId,
        customerPhone: order.customer_phone!,
      });
    }

    expect(rpc).not.toHaveBeenCalled();
  });
});
