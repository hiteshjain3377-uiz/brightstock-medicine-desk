// Confirms a Local plan renewal payment with Razorpay and extends the store subscription.
// The subscription and payment rows are written only here, inside one database function.
// Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature, planId, storeId }
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

async function hmacSha256Hex(key: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign("HMAC", cryptoKey, enc.encode(message));
  return Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const KEY_ID = Deno.env.get("RAZORPAY_KEY_ID");
    const KEY_SECRET = Deno.env.get("RAZORPAY_KEY_SECRET");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!KEY_ID || !KEY_SECRET || !SUPABASE_URL || !SERVICE_KEY) {
      return json({ error: "Server not configured" }, 500);
    }

    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
    const { data: userData, error: userError } = await admin.auth.getUser(jwt);
    const user = userData?.user;
    if (userError || !user?.email) return json({ error: "Please sign in again." }, 401);

    const body = await req.json().catch(() => ({}));
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, planId, storeId } = body ?? {};
    if (
      typeof razorpay_order_id !== "string" ||
      typeof razorpay_payment_id !== "string" ||
      typeof razorpay_signature !== "string" ||
      typeof planId !== "string" ||
      typeof storeId !== "string"
    ) {
      return json({ error: "Invalid request" }, 400);
    }

    // 1. Signature check proves the payment came from Razorpay for this order.
    const expected = await hmacSha256Hex(KEY_SECRET, `${razorpay_order_id}|${razorpay_payment_id}`);
    if (expected !== razorpay_signature) {
      console.error("Signature mismatch", { razorpay_order_id });
      return json({ error: "Invalid signature", verified: false }, 400);
    }

    // 2. The store must belong to this user.
    const { data: store } = await admin
      .from("medico_stores")
      .select("id, owner_email")
      .eq("id", storeId)
      .maybeSingle();
    if (!store || String(store.owner_email ?? "").toLowerCase() !== user.email.toLowerCase()) {
      return json({ error: "This store is not linked to your account." }, 403);
    }

    // 3. The plan price comes from the database, not from the browser.
    const { data: plan } = await admin
      .from("subscription_plans")
      .select("id, plan_key, plan_tier, price, duration_months, is_active")
      .eq("id", planId)
      .maybeSingle();
    if (!plan || !plan.is_active || plan.plan_tier !== "local" || !(Number(plan.price) > 0)) {
      return json({ error: "Select an active Local plan." }, 400);
    }

    // 4. Ask Razorpay that the order and payment match this plan, store and user.
    const auth = btoa(`${KEY_ID}:${KEY_SECRET}`);
    const rpHeaders = { Authorization: `Basic ${auth}` };
    const [orderRes, paymentRes] = await Promise.all([
      fetch(`https://api.razorpay.com/v1/orders/${razorpay_order_id}`, { headers: rpHeaders }),
      fetch(`https://api.razorpay.com/v1/payments/${razorpay_payment_id}`, { headers: rpHeaders }),
    ]);
    const order = await orderRes.json().catch(() => null);
    const payment = await paymentRes.json().catch(() => null);
    if (!orderRes.ok || !paymentRes.ok || !order || !payment) {
      return json({ error: "Could not confirm the payment with Razorpay." }, 502);
    }

    const expectedPaise = Math.round(Number(plan.price) * 100);
    const notes = order.notes ?? {};
    if (
      order.amount !== expectedPaise ||
      order.currency !== "INR" ||
      notes.planId !== plan.id ||
      notes.storeId !== storeId ||
      notes.userId !== user.id
    ) {
      return json({ error: "Payment does not match this plan.", verified: false }, 400);
    }
    if (payment.order_id !== razorpay_order_id || payment.status !== "captured" || payment.amount !== expectedPaise) {
      return json({ error: "Payment is not completed.", verified: false }, 400);
    }

    // 5. One database call: store the payment and extend the subscription together.
    const { data: endDate, error: rpcError } = await admin.rpc("record_subscription_payment", {
      p_store_id: storeId,
      p_plan_key: plan.plan_key,
      p_duration_months: plan.duration_months,
      p_amount: Number(plan.price),
      p_razorpay_order_id: razorpay_order_id,
      p_razorpay_payment_id: razorpay_payment_id,
      p_razorpay_signature: razorpay_signature,
    });
    if (rpcError) {
      if (rpcError.code === "23505") {
        return json({ error: "This payment was already applied.", verified: true }, 409);
      }
      console.error("record_subscription_payment failed:", rpcError);
      return json({ error: "Could not save the renewal." }, 500);
    }

    return json({ verified: true, endDate, paymentId: razorpay_payment_id });
  } catch (err) {
    console.error("subscription-renew-verify-payment exception:", err);
    return json({ error: (err as Error).message ?? "Unknown error" }, 500);
  }
});
