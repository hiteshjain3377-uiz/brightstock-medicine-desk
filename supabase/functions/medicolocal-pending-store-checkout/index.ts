import { stagedReleaseResponse } from '../_shared/medicolocal/release-gate.ts';
// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.
// Public endpoint that powers the SALEzy-branded payment page shown after a
// customer clicks "Proceed to Pay" in the payment-request email.
//
// Two actions:
//   { action: "info",   pendingId }
//     -> returns sanitized summary (plan, addons, breakdown, branding) and a
//        Razorpay order_id + key_id so the page can open the standard
//        Razorpay JS checkout popup. The order is created lazily and
//        memoised on the pending row so refreshes don't spawn new orders.
//
//   { action: "verify", pendingId, razorpay_order_id, razorpay_payment_id, razorpay_signature }
//     -> verifies the HMAC signature, records the payment_id on the pending
//        row, then forwards to finalize-store-payment which will create the
//        store + subscription + add-ons.
import { createHostClient } from "../_shared/medicolocal/host-client.ts";
const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body, status = 200) => new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
});
async function hmacSha256Hex(secret, message) {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
    return Array.from(new Uint8Array(sig))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
}
Deno.serve(async (req) => {
    const staged = stagedReleaseResponse(req); if (staged) return staged;
    if (req.method === "OPTIONS") {
        return new Response(null, { headers: corsHeaders });
    }
    try {
        const RAZORPAY_KEY_ID = Deno.env.get("RAZORPAY_KEY_ID");
        const RAZORPAY_KEY_SECRET = Deno.env.get("RAZORPAY_KEY_SECRET");
        const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
        const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
        if (!SUPABASE_URL || !SERVICE_ROLE)
            return json({ error: "Server configuration error" }, 500);
        if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
            return json({ error: "Razorpay keys not configured" }, 500);
        }
        const body = await req.json().catch(() => ({}));
        const { action, pendingId } = body ?? {};
        if (!pendingId || typeof pendingId !== "string") {
            return json({ error: "Invalid pendingId" }, 400);
        }
        const supabase = createHostClient();
        const { data: pending, error: loadErr } = await supabase
            .from("medicolocal_pending_store_payments")
            .select("*")
            .eq("id", pendingId)
            .maybeSingle();
        if (loadErr) {
            console.error("Pending checkout lookup failed:", loadErr);
            return json({ error: "Could not load payment request. Please try again." }, 500);
        }
        if (!pending) {
            return json({ error: "Payment request not found" }, 404);
        }
        // ===== INFO =====
        if (action === "info") {
            const alreadyPaid = pending.status === "paid" || !!pending.created_store_id;
            const sd = (pending.signup_data ?? {});
            const summary = {
                pendingId: pending.id,
                amount: Number(pending.amount),
                currency: pending.currency || "INR",
                currencySymbol: sd.country?.currency_symbol || "₹",
                storeName: sd.storeName || null,
                ownerName: sd.ownerName || null,
                ownerEmail: sd.ownerEmail || pending.store_email,
                ownerContact: sd.ownerContactNumber || sd.storeContactNumber || "",
                plan: sd.selectedPlan
                    ? {
                        id: sd.selectedPlan.id,
                        name: sd.selectedPlan.name,
                        duration: sd.selectedPlan.duration,
                        price: sd.selectedPlan.price,
                    }
                    : null,
                planPrice: sd.planPrice ?? null,
                registrationFee: sd.registrationFee ?? 0,
                addons: Array.isArray(sd.selectedAddonPlans)
                    ? sd.selectedAddonPlans.map((p) => ({
                        addon_key: p.addon_key,
                        price: p.adjustedPrice ?? p.price,
                        duration_months: p.duration_months,
                    }))
                    : [],
                totalAmount: sd.totalAmount ?? Number(pending.amount),
                status: pending.status,
                alreadyPaid,
                createdStoreId: pending.created_store_id || null,
            };
            if (alreadyPaid) {
                return json({ summary, razorpay: null });
            }
            // Lazily create / reuse a Razorpay order so the page can open
            // the standard JS checkout popup.
            let orderId = pending.razorpay_order_id;
            const amountMinor = Math.round(Number(pending.amount) * 100);
            if (!orderId) {
                const auth = btoa(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`);
                const receipt = `pend_${String(pending.id).slice(0, 30)}`.slice(0, 40);
                const rpRes = await fetch("https://api.razorpay.com/v1/orders", {
                    method: "POST",
                    headers: {
                        Authorization: `Basic ${auth}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        amount: amountMinor,
                        currency: pending.currency || "INR",
                        receipt,
                        notes: { pending_id: pending.id },
                    }),
                });
                const rpData = await rpRes.json();
                if (!rpRes.ok) {
                    console.error("razorpay order create failed:", rpData);
                    return json({ error: "Could not start payment", details: rpData }, 502);
                }
                orderId = rpData.id;
                await supabase
                    .from("medicolocal_pending_store_payments")
                    .update({ razorpay_order_id: orderId })
                    .eq("id", pending.id);
            }
            return json({
                summary,
                razorpay: {
                    keyId: RAZORPAY_KEY_ID,
                    orderId,
                    amount: amountMinor,
                    currency: pending.currency || "INR",
                },
            });
        }
        // ===== VERIFY =====
        if (action === "verify") {
            const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body ?? {};
            if (typeof razorpay_order_id !== "string" ||
                typeof razorpay_payment_id !== "string" ||
                typeof razorpay_signature !== "string") {
                return json({ error: "Missing Razorpay fields" }, 400);
            }
            if (pending.razorpay_order_id &&
                pending.razorpay_order_id !== razorpay_order_id) {
                return json({ error: "Order mismatch" }, 400);
            }
            const expected = await hmacSha256Hex(RAZORPAY_KEY_SECRET, `${razorpay_order_id}|${razorpay_payment_id}`);
            if (expected !== razorpay_signature) {
                return json({ error: "Invalid payment signature" }, 400);
            }
            // Persist payment_id so finalize-store-payment can short-circuit
            // the payment_link lookup and create the store directly.
            await supabase
                .from("medicolocal_pending_store_payments")
                .update({
                razorpay_order_id,
                payment_id: razorpay_payment_id,
                paid_at: new Date().toISOString(),
            })
                .eq("id", pending.id);
            // Forward to finalize-store-payment to create store/subscription/addons.
            const finalizeRes = await fetch(`${SUPABASE_URL}/functions/v1/medicolocal-finalize-store-payment`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${SERVICE_ROLE}`,
                    apikey: SERVICE_ROLE,
                },
                body: JSON.stringify({ pendingId }),
            });
            const finalizeData = await finalizeRes.json().catch(() => ({}));
            if (!finalizeRes.ok) {
                console.error("finalize forward failed:", finalizeData);
                return json({
                    verified: true,
                    finalized: false,
                    paymentReceived: true,
                    error: finalizeData?.error ||
                        "Payment captured but store creation failed",
                }, 200);
            }
            return json({ verified: true, paymentReceived: true, finalized: true, ...finalizeData });
        }
        return json({ error: "Unknown action" }, 400);
    }
    catch (err) {
        console.error("pending-store-checkout exception:", err);
        return json({ error: err.message || "Unknown error" }, 500);
    }
});
