/**
 * End-to-end tests against the real Lovable Cloud database.
 *
 * These tests exercise the EXACT reject-order code path used by both
 * OrderManagement.updateOrderStatus and CounterOrdersTab.handleRejectOrder
 * (the shared `shouldRevertStampOnTransition` guard + `revertStampForRejectedOrder`
 * helper) and verify the resulting `customer_stamps` row in Postgres.
 *
 * Each test creates an isolated synthetic customer phone scoped to the test
 * run and cleans up after itself.
 */
import { describe, it, expect, afterAll, beforeEach, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://lbewsqjhemkaifdfwebu.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxiZXdzcWpoZW1rYWlmZGZ3ZWJ1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUzMTM4NjUsImV4cCI6MjA5MDg4OTg2NX0.sHL9FLRgpF6wIvkO30oKsKFgwTwlN1FVtePmz4YsP60";

// A real store from the project; the customer_stamps table allows public
// access so we can write+read with the anon key.
const TEST_STORE_ID = "aefe2ddd-9861-40bb-85fa-e1a2dcebe677";

// vi.hoisted lets us share a real client between the mock factory (which is
// hoisted above imports) and the test body.
const { realSupabase } = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
  const { createClient: cc } = (require as any)("@supabase/supabase-js");
  return {
    realSupabase: cc(
      "https://lbewsqjhemkaifdfwebu.supabase.co",
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxiZXdzcWpoZW1rYWlmZGZ3ZWJ1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUzMTM4NjUsImV4cCI6MjA5MDg4OTg2NX0.sHL9FLRgpF6wIvkO30oKsKFgwTwlN1FVtePmz4YsP60"
    ),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: realSupabase }));


import {
  revertStampForRejectedOrder,
  shouldRevertStampOnTransition,
} from "./stamp-revert";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function uniquePhone(label: string): string {
  // Stays in the e164-ish range our DB already uses; prefix marks it as test.
  const stamp = Date.now().toString().slice(-8);
  const rand = Math.floor(Math.random() * 1000)
    .toString()
    .padStart(3, "0");
  return `e2e-${label}-${stamp}${rand}`;
}

async function seedStamps(phone: string, stamps: number, total_earned: number) {
  const { error } = await realSupabase.from("customer_stamps").insert({
    store_id: TEST_STORE_ID,
    customer_phone: phone,
    customer_name: "E2E Test Customer",
    stamps,
    total_earned,
  });
  if (error) throw new Error(`seed failed: ${error.message}`);
}

async function readStamps(phone: string) {
  const { data, error } = await realSupabase
    .from("customer_stamps")
    .select("stamps, total_earned")
    .eq("store_id", TEST_STORE_ID)
    .eq("customer_phone", phone)
    .maybeSingle();
  if (error) throw new Error(`read failed: ${error.message}`);
  return data as { stamps: number; total_earned: number } | null;
}

async function cleanup(phone: string) {
  await realSupabase
    .from("customer_stamps")
    .delete()
    .eq("store_id", TEST_STORE_ID)
    .eq("customer_phone", phone);
}

/**
 * Exact code path from OrderManagement.updateOrderStatus — the guard
 * + helper invocation as it appears in the component.
 */
async function rejectViaOrderManagement(order: {
  status: string;
  customer_phone: string | null;
  store_id: string;
}) {
  const prevStatus = order.status;
  // (skipping the actual `orders` table update — the stamp logic is the unit
  // under test, and the orders table is shared with live data)
  const newStatus = "rejected";

  if (
    shouldRevertStampOnTransition({
      prevStatus,
      nextStatus: newStatus,
      customerPhone: order.customer_phone,
      storeId: order.store_id,
    })
  ) {
    return await revertStampForRejectedOrder({
      storeId: order.store_id,
      customerPhone: order.customer_phone!,
    });
  }
  return { status: "skipped" as const };
}

/**
 * Exact code path from CounterOrdersTab.handleRejectOrder.
 */
async function rejectViaCounterOrdersTab(
  order: { status: string; customer_phone: string | null },
  storeId: string
) {
  const prevStatus = order.status;
  if (
    shouldRevertStampOnTransition({
      prevStatus,
      nextStatus: "rejected",
      customerPhone: order.customer_phone,
      storeId,
    })
  ) {
    return await revertStampForRejectedOrder({
      storeId,
      customerPhone: order.customer_phone!,
    });
  }
  return { status: "skipped" as const };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("E2E: stamp revert via OrderManagement reject path", () => {
  let phone: string;

  beforeEach(() => {
    phone = uniquePhone("om");
  });

  afterAll(async () => {
    // Best-effort cleanup of any stragglers
    await realSupabase
      .from("customer_stamps")
      .delete()
      .eq("store_id", TEST_STORE_ID)
      .like("customer_phone", "e2e-om-%");
  });

  it("decrements stamps + total_earned by 1 on a fresh rejection", async () => {
    await seedStamps(phone, 5, 5);
    try {
      const result = await rejectViaOrderManagement({
        status: "pending",
        customer_phone: phone,
        store_id: TEST_STORE_ID,
      });

      expect(result.status).toBe("reverted");

      const after = await readStamps(phone);
      expect(after).toEqual({ stamps: 4, total_earned: 4 });
    } finally {
      await cleanup(phone);
    }
  });

  it("does NOT decrement when order was already rejected", async () => {
    await seedStamps(phone, 5, 5);
    try {
      const result = await rejectViaOrderManagement({
        status: "rejected",
        customer_phone: phone,
        store_id: TEST_STORE_ID,
      });

      expect(result.status).toBe("skipped");

      const after = await readStamps(phone);
      expect(after).toEqual({ stamps: 5, total_earned: 5 });
    } finally {
      await cleanup(phone);
    }
  });

  it("returns 'no_row' (and does not error) when customer has no stamp record", async () => {
    // Do NOT seed.
    try {
      const result = await rejectViaOrderManagement({
        status: "pending",
        customer_phone: phone,
        store_id: TEST_STORE_ID,
      });

      expect(result.status).toBe("no_row");
      expect(await readStamps(phone)).toBeNull();
    } finally {
      await cleanup(phone);
    }
  });

  it("returns 'already_zero' when stamps and total_earned are 0", async () => {
    await seedStamps(phone, 0, 0);
    try {
      const result = await rejectViaOrderManagement({
        status: "pending",
        customer_phone: phone,
        store_id: TEST_STORE_ID,
      });

      expect(result.status).toBe("already_zero");

      const after = await readStamps(phone);
      expect(after).toEqual({ stamps: 0, total_earned: 0 });
    } finally {
      await cleanup(phone);
    }
  });
});

describe("E2E: stamp revert via CounterOrdersTab reject path", () => {
  let phone: string;

  beforeEach(() => {
    phone = uniquePhone("cnt");
  });

  afterAll(async () => {
    await realSupabase
      .from("customer_stamps")
      .delete()
      .eq("store_id", TEST_STORE_ID)
      .like("customer_phone", "e2e-cnt-%");
  });

  it("decrements stamps + total_earned by 1 on a fresh rejection", async () => {
    await seedStamps(phone, 7, 7);
    try {
      const result = await rejectViaCounterOrdersTab(
        { status: "pending", customer_phone: phone },
        TEST_STORE_ID
      );

      expect(result.status).toBe("reverted");
      expect(await readStamps(phone)).toEqual({ stamps: 6, total_earned: 6 });
    } finally {
      await cleanup(phone);
    }
  });

  it("skips revert for walk-in orders (no customer_phone)", async () => {
    const result = await rejectViaCounterOrdersTab(
      { status: "pending", customer_phone: null },
      TEST_STORE_ID
    );
    expect(result.status).toBe("skipped");
  });

  it("two consecutive rejects on the same fresh order only decrement once", async () => {
    await seedStamps(phone, 3, 3);
    try {
      // First rejection: order was 'pending'
      const order = {
        status: "pending" as string,
        customer_phone: phone,
      };

      const r1 = await rejectViaCounterOrdersTab(order, TEST_STORE_ID);
      expect(r1.status).toBe("reverted");

      // Local state moves to rejected (mirrors what the component does)
      order.status = "rejected";

      // Second click on the same already-rejected order
      const r2 = await rejectViaCounterOrdersTab(order, TEST_STORE_ID);
      expect(r2.status).toBe("skipped");

      // Net: only one decrement applied
      expect(await readStamps(phone)).toEqual({ stamps: 2, total_earned: 2 });
    } finally {
      await cleanup(phone);
    }
  });
});
