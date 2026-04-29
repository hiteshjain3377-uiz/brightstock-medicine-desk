import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Build a chainable mock of the Supabase client with one customer_stamps row.
 * Tracks .update() calls so tests can assert what was written.
 */
function makeSupabaseMock(initialRow: any | null) {
  const updateCalls: any[] = [];

  const select = (_cols: string) => ({
    eq: (_c: string, _v: any) => ({
      eq: (_c2: string, _v2: any) => ({
        maybeSingle: async () => ({ data: initialRow, error: null }),
      }),
    }),
  });

  const update = (payload: any) => {
    updateCalls.push(payload);
    return {
      eq: async (_c: string, _v: any) => ({ data: null, error: null }),
    };
  };

  const from = (_table: string) => ({ select, update });

  return {
    client: { from } as any,
    updateCalls,
  };
}

vi.mock("@/integrations/supabase/client", () => {
  return {
    supabase: { from: () => ({}) }, // overridden per-test below
  };
});

import * as supabaseClient from "@/integrations/supabase/client";
import {
  revertStampForRejectedOrder,
  shouldRevertStampOnTransition,
} from "./stamp-revert";

describe("shouldRevertStampOnTransition", () => {
  const base = {
    customerPhone: "9999999999",
    storeId: "store-1",
  };

  it("returns true on pending -> rejected", () => {
    expect(
      shouldRevertStampOnTransition({
        ...base,
        prevStatus: "pending",
        nextStatus: "rejected",
      })
    ).toBe(true);
  });

  it("returns true on accepted -> rejected", () => {
    expect(
      shouldRevertStampOnTransition({
        ...base,
        prevStatus: "accepted",
        nextStatus: "rejected",
      })
    ).toBe(true);
  });

  it("returns false on rejected -> rejected (idempotency guard)", () => {
    expect(
      shouldRevertStampOnTransition({
        ...base,
        prevStatus: "rejected",
        nextStatus: "rejected",
      })
    ).toBe(false);
  });

  it("returns false when nextStatus is not rejected", () => {
    expect(
      shouldRevertStampOnTransition({
        ...base,
        prevStatus: "pending",
        nextStatus: "completed",
      })
    ).toBe(false);
    expect(
      shouldRevertStampOnTransition({
        ...base,
        prevStatus: "pending",
        nextStatus: "accepted",
      })
    ).toBe(false);
  });

  it("returns false when customerPhone is missing", () => {
    expect(
      shouldRevertStampOnTransition({
        storeId: "store-1",
        prevStatus: "pending",
        nextStatus: "rejected",
        customerPhone: null,
      })
    ).toBe(false);
    expect(
      shouldRevertStampOnTransition({
        storeId: "store-1",
        prevStatus: "pending",
        nextStatus: "rejected",
        customerPhone: "",
      })
    ).toBe(false);
  });

  it("returns false when storeId is missing", () => {
    expect(
      shouldRevertStampOnTransition({
        customerPhone: "1",
        prevStatus: "pending",
        nextStatus: "rejected",
        storeId: null,
      })
    ).toBe(false);
  });
});

describe("revertStampForRejectedOrder", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("decrements stamps and total_earned by 1 on a fresh rejection", async () => {
    const m = makeSupabaseMock({ id: "row-1", stamps: 3, total_earned: 3 });
    (supabaseClient as any).supabase = m.client;

    await revertStampForRejectedOrder({
      storeId: "store-1",
      customerPhone: "9999999999",
    });

    expect(m.updateCalls).toHaveLength(1);
    expect(m.updateCalls[0]).toEqual({ stamps: 2, total_earned: 2 });
  });

  it("floors stamps and total_earned at 0", async () => {
    const m = makeSupabaseMock({ id: "row-1", stamps: 0, total_earned: 0 });
    (supabaseClient as any).supabase = m.client;

    await revertStampForRejectedOrder({
      storeId: "store-1",
      customerPhone: "9999999999",
    });

    // Nothing to revert -> no update issued.
    expect(m.updateCalls).toHaveLength(0);
  });

  it("still decrements total_earned when stamps are 0 (after redemption)", async () => {
    const m = makeSupabaseMock({ id: "row-1", stamps: 0, total_earned: 10 });
    (supabaseClient as any).supabase = m.client;

    await revertStampForRejectedOrder({
      storeId: "store-1",
      customerPhone: "9999999999",
    });

    expect(m.updateCalls).toHaveLength(1);
    expect(m.updateCalls[0]).toEqual({ stamps: 0, total_earned: 9 });
  });

  it("no-ops when no stamp row exists for the customer", async () => {
    const m = makeSupabaseMock(null);
    (supabaseClient as any).supabase = m.client;

    await revertStampForRejectedOrder({
      storeId: "store-1",
      customerPhone: "9999999999",
    });

    expect(m.updateCalls).toHaveLength(0);
  });

  it("no-ops when storeId or customerPhone is missing", async () => {
    const m = makeSupabaseMock({ id: "row-1", stamps: 5, total_earned: 5 });
    (supabaseClient as any).supabase = m.client;

    await revertStampForRejectedOrder({ storeId: "", customerPhone: "1" });
    await revertStampForRejectedOrder({
      storeId: "store-1",
      customerPhone: null,
    });

    expect(m.updateCalls).toHaveLength(0);
  });
});

/**
 * Integration-style: simulate the exact guarded call site used by
 * BOTH OrderManagement.updateOrderStatus and CounterOrdersTab.handleRejectOrder.
 * If this assertion ever changes, both components must be updated together.
 */
describe("reject-order call site contract", () => {
  it("invokes the helper exactly once per real pending->rejected transition", async () => {
    const m = makeSupabaseMock({ id: "row-1", stamps: 4, total_earned: 4 });
    (supabaseClient as any).supabase = m.client;

    const order = {
      status: "pending",
      customer_phone: "9999999999",
    };
    const storeId = "store-1";

    // Simulate first reject click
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
    order.status = "rejected"; // local state updated by the component

    // Simulate the user (or a stale UI) clicking reject AGAIN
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

    // Only the first click should have written to the DB.
    expect(m.updateCalls).toHaveLength(1);
    expect(m.updateCalls[0]).toEqual({ stamps: 3, total_earned: 3 });
  });

  it("does not invoke helper when order has no customer_phone (walk-in)", async () => {
    const m = makeSupabaseMock({ id: "row-1", stamps: 4, total_earned: 4 });
    (supabaseClient as any).supabase = m.client;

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

    expect(m.updateCalls).toHaveLength(0);
  });
});
