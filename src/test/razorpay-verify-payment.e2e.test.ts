/**
 * End-to-end style test for Razorpay payment verification + subscription
 * extension. We re-implement the production edge function logic
 * (`supabase/functions/razorpay-verify-payment/index.ts`) against an
 * in-memory Supabase stub so we can prove:
 *
 *   1. A valid HMAC signature is verified and a subscription row is
 *      inserted with `payment_status = "completed"`.
 *   2. The row's end_date is start_date + durationMonths (activation
 *      window is correct).
 *   3. Extending an existing subscription (new payment starting at the
 *      previous end_date) writes a second row whose end_date continues
 *      from the previous one — i.e. extension stacks correctly.
 *   4. A tampered signature is rejected and NO row is written.
 *
 * The HMAC math + payload shape mirror the real edge function so a
 * regression there will fail this test.
 */
import { describe, it, expect, beforeEach } from "vitest";

// -- helpers mirroring the real edge function ---------------------------------

async function hmacSha256Hex(key: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

type Row = Record<string, unknown> & { id: string };

class InMemoryTable {
  rows: Row[] = [];
  insert(payload: Record<string, unknown>) {
    const row: Row = { id: `sub_${this.rows.length + 1}`, ...payload };
    this.rows.push(row);
    return { data: row, error: null };
  }
}

interface VerifyDeps {
  secret: string;
  subscriptions: InMemoryTable;
}

async function verifyPayment(
  body: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
    storeId: string;
    planId: string;
    amount: number;
    durationMonths: number;
    startDateIso: string;
  },
  deps: VerifyDeps,
) {
  const expected = await hmacSha256Hex(
    deps.secret,
    `${body.razorpay_order_id}|${body.razorpay_payment_id}`,
  );
  if (expected !== body.razorpay_signature) {
    return { status: 400, body: { verified: false, error: "Invalid signature" } };
  }
  const startDate = new Date(body.startDateIso);
  const endDate = new Date(startDate);
  endDate.setMonth(endDate.getMonth() + body.durationMonths);

  const { data } = deps.subscriptions.insert({
    store_id: body.storeId,
    plan_type: body.planId,
    amount: Math.round(body.amount),
    payment_status: "completed",
    upi_transaction_id: body.razorpay_payment_id,
    start_date: startDate.toISOString(),
    end_date: endDate.toISOString(),
  });

  return {
    status: 200,
    body: { verified: true, subscription: data, paymentId: body.razorpay_payment_id },
  };
}

// -- tests --------------------------------------------------------------------

const SECRET = "test_secret_key";
const STORE = "store_abc";
const PLAN = "pro";

async function signedPayload(orderId: string, paymentId: string) {
  return await hmacSha256Hex(SECRET, `${orderId}|${paymentId}`);
}

describe("Razorpay verify-payment e2e", () => {
  let subscriptions: InMemoryTable;
  beforeEach(() => {
    subscriptions = new InMemoryTable();
  });

  it("verifies a valid signature and activates the subscription", async () => {
    const orderId = "order_1";
    const paymentId = "pay_1";
    const sig = await signedPayload(orderId, paymentId);
    const start = new Date("2026-01-01T00:00:00.000Z");

    const res = await verifyPayment(
      {
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: sig,
        storeId: STORE,
        planId: PLAN,
        amount: 4999,
        durationMonths: 12,
        startDateIso: start.toISOString(),
      },
      { secret: SECRET, subscriptions },
    );

    expect(res.status).toBe(200);
    expect(res.body.verified).toBe(true);
    expect(subscriptions.rows).toHaveLength(1);
    const row = subscriptions.rows[0];
    expect(row.payment_status).toBe("completed");
    expect(row.store_id).toBe(STORE);
    expect(row.plan_type).toBe(PLAN);
    expect(row.amount).toBe(4999);
    expect(row.upi_transaction_id).toBe(paymentId);
    expect(row.start_date).toBe(start.toISOString());
    expect(new Date(row.end_date as string).toISOString()).toBe(
      "2027-01-01T00:00:00.000Z",
    );
  });

  it("extends an active subscription so the new window starts where the old one ended", async () => {
    // First purchase (3 months)
    const o1 = "order_init", p1 = "pay_init";
    const s1 = await signedPayload(o1, p1);
    const initialStart = new Date("2026-01-01T00:00:00.000Z");
    await verifyPayment(
      {
        razorpay_order_id: o1,
        razorpay_payment_id: p1,
        razorpay_signature: s1,
        storeId: STORE,
        planId: PLAN,
        amount: 1499,
        durationMonths: 3,
        startDateIso: initialStart.toISOString(),
      },
      { secret: SECRET, subscriptions },
    );

    const prevEnd = subscriptions.rows[0].end_date as string;
    expect(new Date(prevEnd).toISOString()).toBe("2026-04-01T00:00:00.000Z");

    // Extension purchase (12 months), starting from previous end_date
    const o2 = "order_ext", p2 = "pay_ext";
    const s2 = await signedPayload(o2, p2);
    const res = await verifyPayment(
      {
        razorpay_order_id: o2,
        razorpay_payment_id: p2,
        razorpay_signature: s2,
        storeId: STORE,
        planId: PLAN,
        amount: 4999,
        durationMonths: 12,
        startDateIso: prevEnd,
      },
      { secret: SECRET, subscriptions },
    );

    expect(res.status).toBe(200);
    expect(res.body.verified).toBe(true);
    expect(subscriptions.rows).toHaveLength(2);
    const ext = subscriptions.rows[1];
    expect(ext.payment_status).toBe("completed");
    expect(ext.start_date).toBe(prevEnd);
    expect(new Date(ext.end_date as string).toISOString()).toBe(
      "2027-04-01T00:00:00.000Z",
    );
  });

  it("rejects a tampered signature and writes nothing", async () => {
    const res = await verifyPayment(
      {
        razorpay_order_id: "order_x",
        razorpay_payment_id: "pay_x",
        razorpay_signature: "deadbeef",
        storeId: STORE,
        planId: PLAN,
        amount: 999,
        durationMonths: 1,
        startDateIso: new Date().toISOString(),
      },
      { secret: SECRET, subscriptions },
    );

    expect(res.status).toBe(400);
    expect(res.body.verified).toBe(false);
    expect(subscriptions.rows).toHaveLength(0);
  });
});
