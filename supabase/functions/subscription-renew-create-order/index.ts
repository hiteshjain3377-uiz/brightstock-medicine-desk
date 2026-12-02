// Creates a Razorpay order for a Local plan renewal.
// The price is read from the plans table here; the browser never sends an amount.
// Body: { planId, storeId }  ->  { orderId, amount, currency, keyId }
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

    // Identify the signed-in user from their token (never trust a user id from the body).
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
    const { data: userData, error: userError } = await admin.auth.getUser(jwt);
    const user = userData?.user;
    if (userError || !user?.email) return json({ error: "Please sign in again." }, 401);

    const body = await req.json().catch(() => ({}));
    const { planId, storeId } = body ?? {};
    if (typeof planId !== "string" || !planId || typeof storeId !== "string" || !storeId) {
      return json({ error: "Invalid request" }, 400);
    }

    const { data: store } = await admin
      .from("medico_stores")
      .select("id, owner_email")
      .eq("id", storeId)
      .maybeSingle();
    if (!store || String(store.owner_email ?? "").toLowerCase() !== user.email.toLowerCase()) {
      return json({ error: "This store is not linked to your account." }, 403);
    }

    const { data: plan } = await admin
      .from("subscription_plans")
      .select("id, plan_key, plan_tier, price, duration_months, is_active")
      .eq("id", planId)
      .maybeSingle();
    if (!plan || !plan.is_active || plan.plan_tier !== "local" || !(Number(plan.price) > 0)) {
      return json({ error: "Select an active Local plan." }, 400);
    }

    const amountPaise = Math.round(Number(plan.price) * 100);
    const receipt = `sub_${storeId.replace(/-/g, "").slice(0, 12)}_${Date.now()}`.slice(0, 40);
    const auth = btoa(`${KEY_ID}:${KEY_SECRET}`);

    const rpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt,
        notes: { planId: plan.id, storeId, userId: user.id },
      }),
    });
    const rpData = await rpRes.json().catch(() => ({}));
    if (!rpRes.ok || !rpData?.id) {
      console.error("Razorpay order error:", rpData);
      return json({ error: "Could not create the payment order." }, 502);
    }

    return json({
      orderId: rpData.id,
      amount: rpData.amount,
      currency: rpData.currency,
      keyId: KEY_ID,
    });
  } catch (err) {
    console.error("subscription-renew-create-order exception:", err);
    return json({ error: (err as Error).message ?? "Unknown error" }, 500);
  }
});
