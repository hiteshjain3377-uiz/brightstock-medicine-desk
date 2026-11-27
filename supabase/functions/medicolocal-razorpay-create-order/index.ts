import { stagedReleaseResponse } from '../_shared/medicolocal/release-gate.ts';
// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.
// Creates a Razorpay order for a subscription plan purchase.
// Returns: { orderId, amount, currency, keyId }
const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
};
Deno.serve(async (req) => {
    const staged = stagedReleaseResponse(req); if (staged) return staged;
    if (req.method === "OPTIONS") {
        return new Response(null, { headers: corsHeaders });
    }
    try {
        const RAZORPAY_KEY_ID = Deno.env.get("RAZORPAY_KEY_ID");
        const RAZORPAY_KEY_SECRET = Deno.env.get("RAZORPAY_KEY_SECRET");
        if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
            return new Response(JSON.stringify({ error: "Razorpay keys not configured" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        const body = await req.json().catch(() => ({}));
        const { amount, currency, planId, storeId, notes } = body ?? {};
        // Validate inputs
        if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
            return new Response(JSON.stringify({ error: "Invalid amount" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        if (typeof planId !== "string" || !planId) {
            return new Response(JSON.stringify({ error: "Invalid planId" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        if (typeof storeId !== "string" || !storeId) {
            return new Response(JSON.stringify({ error: "Invalid storeId" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        const cur = (typeof currency === "string" && currency.length === 3
            ? currency
            : "INR").toUpperCase();
        // Razorpay expects integer minor units (paise for INR)
        const amountMinor = Math.round(amount * 100);
        // Receipt must be <= 40 chars
        const receipt = `r_${storeId.slice(0, 8)}_${Date.now()}`.slice(0, 40);
        const auth = btoa(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`);
        const rpRes = await fetch("https://api.razorpay.com/v1/orders", {
            method: "POST",
            headers: {
                "Authorization": `Basic ${auth}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                amount: amountMinor,
                currency: cur,
                receipt,
                notes: { planId, storeId, ...(notes && typeof notes === "object" ? notes : {}) },
            }),
        });
        const rpData = await rpRes.json();
        if (!rpRes.ok) {
            console.error("Razorpay order error:", rpData);
            return new Response(JSON.stringify({ error: "Razorpay order failed", details: rpData }), { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        return new Response(JSON.stringify({
            orderId: rpData.id,
            amount: rpData.amount,
            currency: rpData.currency,
            keyId: RAZORPAY_KEY_ID,
        }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    catch (err) {
        console.error("create-order exception:", err);
        return new Response(JSON.stringify({ error: err.message ?? "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
});
