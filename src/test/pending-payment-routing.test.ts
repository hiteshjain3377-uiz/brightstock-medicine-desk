import { describe, expect, it, vi } from "vitest";
import ts from "typescript";
import createSource from "../../supabase/functions/create-store-payment-link/index.ts?raw";
import checkoutSource from "../../supabase/functions/pending-store-checkout/index.ts?raw";
import finalizeSource from "../../supabase/functions/finalize-store-payment/index.ts?raw";
import { storeRegistrationDetails } from "../lib/store-registration-details";

function handler(source: string, host: unknown, fetchMock: unknown) {
  let serve: ((request: Request) => Promise<Response>) | undefined;
  const deno = {
    env: { get: (name: string) => name === "SUPABASE_URL" ? "https://functions.example.test" : "test-only" },
    serve: (callback: typeof serve) => { serve = callback; },
  };
  const js = ts.transpileModule(source.replace(/^import .*;\n/gm, ""), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
  }).outputText;
  new Function("Deno", "createHostClient", "fetch", "sendTemplateEmail", "storeRegistrationDetails", js)(deno, () => host, fetchMock, vi.fn(), storeRegistrationDetails);
  if (!serve) throw new Error("Missing payment handler");
  return serve;
}

describe("Signup pending payments on the shared store backend", () => {
  it("retains the configured state and GST through paid store activation", async () => {
    const rows: Record<string, any> = {};
    const pending = { id: "pending-test", store_email: "store@example.test", payment_id: "verified-payment", signup_data: { storeName: "Rice Store", ownerName: "Owner", gst_number: "27ABCDE1234F1Z5", address_state: "West Bengal", country: { country_name: "India", country_code: "IN", currency_code: "INR", currency_symbol: "₹" } } };
    const host = {
      rpc: async () => ({ data: "RIC123", error: null }),
      from: (table: string) => {
        const chain: any = {
          select: () => chain, eq: () => chain,
          maybeSingle: async () => ({ data: pending, error: null }),
          insert: (row: any) => { rows[table] = row; return chain; },
          single: async () => ({ data: { id: "store-test" }, error: null }),
          update: () => chain,
          then: (resolve: any) => Promise.resolve({ error: null }).then(resolve),
        };
        return chain;
      },
    };
    const response = await handler(finalizeSource, host, vi.fn())(new Request("https://functions.example.test/payment", { method: "POST", body: JSON.stringify({ pendingId: "pending-test" }) }));
    expect(response.status).toBe(200);
    expect(rows.medico_stores).toMatchObject({ gst_number: "27ABCDE1234F1Z5", address_state: "West Bengal", address_country: "India", country_name: "India" });
  });
  it("saves a payment link before requesting the branded email from Cloud", async () => {
    const writes: unknown[] = [];
    const chain: any = {
      insert: vi.fn((data) => { writes.push(data); return chain; }),
      select: () => chain,
      single: async () => ({ data: { id: "pending-test" }, error: null }),
      update: vi.fn((data) => { writes.push(data); return chain; }),
      eq: async () => ({ error: null }),
    };
    const host = { from: vi.fn(() => chain) };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ id: "plink_test", short_url: "https://pay.example.test/link", status: "created" }))
      .mockResolvedValueOnce(Response.json({ success: true }));
    const response = await handler(createSource, host, fetchMock)(new Request("https://functions.example.test/create", {
      method: "POST", body: JSON.stringify({ amount: 3, storeEmail: "store@example.test", signupData: { storeName: "Test" }, callbackOrigin: "https://salezy.bisionn.in" }),
    }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ pendingId: "pending-test", paymentLinkId: "plink_test" });
    expect(host.from).toHaveBeenCalledWith("medico_pending_store_payments");
    expect(writes).toContainEqual(expect.objectContaining({ amount: 3, status: "pending" }));
    expect(writes).toContainEqual(expect.objectContaining({ razorpay_payment_link_id: "plink_test" }));
    expect(fetchMock.mock.calls[1][0]).toBe("https://functions.example.test/functions/v1/send-transactional-email");
  });

  it.each([["checkout", checkoutSource], ["finalization", finalizeSource]])("reads the shared pending row during %s", async (_label, source) => {
    const chain: any = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: null, error: null }) };
    const host = { from: vi.fn(() => chain) };
    const response = await handler(source, host, vi.fn())(new Request("https://functions.example.test/payment", {
      method: "POST", body: JSON.stringify({ action: "info", pendingId: "missing-test" }),
    }));
    expect(response.status).toBe(404);
    expect(host.from).toHaveBeenCalledWith("medico_pending_store_payments");
  });
});