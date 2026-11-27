// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.
// Verifies a Razorpay payment signature and activates the subscription.
// Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature,
//         storeId, planId, amount, durationMonths, startDateIso }
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
const SUBSCRIPTION_TABLES = ["medicolocal_store_subscriptions", "store_subscriptions"];
const isMissingTableError = (error) => error?.code === "PGRST205" || error?.code === "42P01" || error?.message?.includes("Could not find the table");
async function hmacSha256Hex(key, message) {
    const enc = new TextEncoder();
    const cryptoKey = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sigBuf = await crypto.subtle.sign("HMAC", cryptoKey, enc.encode(message));
    return Array.from(new Uint8Array(sigBuf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
}
Deno.serve(async (req) => {
    if (req.method === "OPTIONS") {
        return new Response(null, { headers: corsHeaders });
    }
    try {
        const RAZORPAY_KEY_SECRET = Deno.env.get("RAZORPAY_KEY_SECRET");
        const SUPABASE_URL = Deno.env.get("NEW_HOST_SUPABASE_URL") ||
            Deno.env.get("HOST_SUPABASE_URL") ||
            Deno.env.get("SUPABASE_URL");
        const SERVICE_KEY = Deno.env.get("NEW_HOST_SERVICE_ROLE_KEY") ||
            Deno.env.get("HOST_SERVICE_ROLE_KEY") ||
            Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
        if (!RAZORPAY_KEY_SECRET || !SUPABASE_URL || !SERVICE_KEY) {
            return new Response(JSON.stringify({ error: "Server not configured" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        const body = await req.json().catch(() => ({}));
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature, storeId, planId, amount, durationMonths, startDateIso, skipSubscriptionInsert, } = body ?? {};
        if (typeof razorpay_order_id !== "string" ||
            typeof razorpay_payment_id !== "string" ||
            typeof razorpay_signature !== "string" ||
            typeof storeId !== "string" ||
            typeof planId !== "string" ||
            typeof amount !== "number" ||
            typeof durationMonths !== "number") {
            return new Response(JSON.stringify({ error: "Invalid payload" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        const expectedSignature = await hmacSha256Hex(RAZORPAY_KEY_SECRET, `${razorpay_order_id}|${razorpay_payment_id}`);
        if (expectedSignature !== razorpay_signature) {
            console.error("Signature mismatch", { razorpay_order_id });
            return new Response(JSON.stringify({ error: "Invalid signature", verified: false }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        // If the caller will create the store + subscription itself, just confirm verification.
        if (skipSubscriptionInsert) {
            return new Response(JSON.stringify({ verified: true, paymentId: razorpay_payment_id }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        // Activate subscription using service role
        const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
            auth: { persistSession: false },
        });
        const startDate = startDateIso ? new Date(startDateIso) : new Date();
        if (isNaN(startDate.getTime())) {
            return new Response(JSON.stringify({ error: "Invalid startDateIso" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        const endDate = new Date(startDate);
        endDate.setMonth(endDate.getMonth() + durationMonths);
        const subscriptionPayload = {
            store_id: storeId,
            plan_type: planId,
            amount: Math.round(amount),
            payment_status: "completed",
            upi_transaction_id: razorpay_payment_id,
            start_date: startDate.toISOString(),
            end_date: endDate.toISOString(),
        };
        let insertData = null;
        let insertError = null;
        let insertedTable = "";
        for (const table of SUBSCRIPTION_TABLES) {
            const result = await supabase
                .from(table)
                .insert(subscriptionPayload)
                .select()
                .single();
            if (!result.error) {
                insertData = result.data;
                insertedTable = table;
                insertError = null;
                break;
            }
            insertError = result.error;
            if (!isMissingTableError(result.error))
                break;
        }
        if (insertError) {
            console.error("Subscription insert error:", insertError);
            return new Response(JSON.stringify({
                error: "Subscription save failed",
                details: insertError.message,
                verified: true,
            }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        const { data: activatedStore, error: storeUpdateError } = await supabase
            .from("medicolocal_stores")
            .update({ status: "active" })
            .eq("id", storeId)
            .select("id, name, status")
            .maybeSingle();
        if (storeUpdateError) {
            console.error("Store activation error:", storeUpdateError);
            return new Response(JSON.stringify({
                error: "Store activation failed",
                details: storeUpdateError.message,
                verified: true,
                subscription: insertData,
            }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        return new Response(JSON.stringify({
            verified: true,
            subscription: insertData,
            store: activatedStore,
            table: insertedTable,
            paymentId: razorpay_payment_id,
        }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    catch (err) {
        console.error("verify-payment exception:", err);
        return new Response(JSON.stringify({ error: err.message ?? "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
});
