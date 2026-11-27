import { stagedReleaseResponse } from '../_shared/medicolocal/release-gate.ts';
// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.
// Creates a Razorpay Payment Link for a store signup and stores the pending
// signup data. Razorpay emails the payment link to the customer automatically
// (notify.email = true). After payment, the callback URL on the link brings
// the user back to the app where finalize-store-payment creates the store.
import { createHostClient } from "../_shared/medicolocal/host-client.ts";
import { sendTemplateEmail } from "../_shared/transactional-email-templates/send-email.ts";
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
        const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
        const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
        if (!SUPABASE_URL || !SERVICE_ROLE) {
            return new Response(JSON.stringify({ error: "Server configuration error" }), {
                status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
        }
        if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
            return new Response(JSON.stringify({ error: "Razorpay keys not configured" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        const body = await req.json().catch(() => ({}));
        const { amount, currency = "INR", storeEmail, ownerName, ownerContact, description, callbackOrigin, signupData, } = body ?? {};
        if (typeof amount !== "number" || amount <= 0) {
            return new Response(JSON.stringify({ error: "Invalid amount" }), {
                status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
        }
        if (!storeEmail || typeof storeEmail !== "string") {
            return new Response(JSON.stringify({ error: "Invalid storeEmail" }), {
                status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
        }
        if (!signupData || typeof signupData !== "object") {
            return new Response(JSON.stringify({ error: "Invalid signupData" }), {
                status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
        }
        // Pending rows live alongside MEDIco stores in the shared backend.
        // SUPABASE_URL remains the local function endpoint for email dispatch.
        const supabase = createHostClient();
        // 1. Insert pending record (gets the id we'll embed in the callback URL)
        const { data: pending, error: insErr } = await supabase
            .from("medicolocal_pending_store_payments")
            .insert({
            store_email: storeEmail.trim().toLowerCase(),
            signup_data: signupData,
            amount,
            currency,
            status: "pending",
        })
            .select("id")
            .single();
        if (insErr || !pending) {
            console.error("Pending insert failed:", insErr);
            return new Response(JSON.stringify({ error: "Could not create pending record" }), {
                status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
        }
        const pendingId = pending.id;
        const origin = (callbackOrigin && typeof callbackOrigin === "string")
            ? callbackOrigin.replace(/\/$/, "")
            : "https://medico.bisionn.in";
        const callbackUrl = `${origin}/store-signup/payment-callback?pending_id=${pendingId}`;
        // 2. Create Razorpay Payment Link
        const auth = btoa(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`);
        const amountMinor = Math.round(amount * 100);
        const rpRes = await fetch("https://api.razorpay.com/v1/payment_links", {
            method: "POST",
            headers: {
                Authorization: `Basic ${auth}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                amount: amountMinor,
                currency,
                accept_partial: false,
                description: (description || "Store Registration").slice(0, 2048),
                customer: {
                    name: ownerName || "",
                    email: storeEmail.trim().toLowerCase(),
                    contact: ownerContact || "",
                },
                notify: { sms: false, email: false },
                reminder_enable: true,
                notes: { pending_id: pendingId },
                callback_url: callbackUrl,
                callback_method: "get",
                // Brand the hosted Razorpay checkout so it matches the in-app popup:
                // Bisionn name + logo, white theme. Method restriction (only UPI / Cards
                // / Netbanking) on hosted Payment Links requires a Checkout Config ID
                // configured in the Razorpay Dashboard.
                options: {
                    checkout: {
                        name: "Bisionn",
                        description: (description || "Store Registration").slice(0, 255),
                        image: "https://medico.bisionn.in/bisionn-logo.jpeg",
                        theme: { color: "#ffffff" },
                        prefill: {
                            name: ownerName || "",
                            email: storeEmail.trim().toLowerCase(),
                            contact: ownerContact || "",
                        },
                        method: {
                            upi: true,
                            card: true,
                            netbanking: true,
                            wallet: false,
                            emi: false,
                            paylater: false,
                        },
                    },
                },
            }),
        });
        const rpData = await rpRes.json();
        if (!rpRes.ok) {
            console.error("Razorpay payment_links error:", rpData);
            await supabase
                .from("medicolocal_pending_store_payments")
                .update({ status: "failed" })
                .eq("id", pendingId);
            return new Response(JSON.stringify({ error: "Razorpay link creation failed", details: rpData }), { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        const { error: saveError } = await supabase
            .from("medicolocal_pending_store_payments")
            .update({
            razorpay_payment_link_id: rpData.id,
            razorpay_payment_link_url: rpData.short_url,
            razorpay_short_url: rpData.short_url,
        })
            .eq("id", pendingId);
        if (saveError) {
            console.error("Payment link persistence failed:", saveError);
            return new Response(JSON.stringify({ error: "Could not save payment link. Please try again." }), {
                status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
        }
        // 3. Send our own MEDIco-branded payment request email (don't rely on Razorpay's template)
        try {
            const storeName = signupData?.storeName ||
                signupData?.store_name ||
                signupData?.name ||
                null;
            const planLabel = (description && String(description)) ||
                `${signupData?.selectedPlan?.name || "MEDIco"} — Store Registration`;
            // The email points customers to the MEDIco-branded checkout page —
            // NOT the raw Razorpay short URL — so they see plan features + price
            // breakdown before paying, then the standard Razorpay popup opens.
            const MEDIcoPaymentUrl = `${origin}/store-signup/pay?pending_id=${pendingId}`;
            let emailErr = null;
            try {
                await sendTemplateEmail("payment-request", storeEmail.trim().toLowerCase(), {
                    idempotencyKey: `payment-request-${pendingId}`,
                    templateData: {
                        ownerName: ownerName || null,
                        storeName,
                        planLabel,
                        amount,
                        currencySymbol: currency === "INR" ? "₹" : currency,
                        paymentUrl: MEDIcoPaymentUrl,
                        expiresInHours: 24,
                    },
                });
            }
            catch (sendErr) {
                emailErr = sendErr?.code || String(sendErr);
            }
            if (emailErr) {
                const errText = emailErr;
                console.error("payment-request email failed:", errText);
                await supabase
                    .from("medicolocal_pending_store_payments")
                    .update({ status: "email_failed" })
                    .eq("id", pendingId);
                return new Response(JSON.stringify({ error: "Payment link was created, but the email could not be sent. Please try again.", details: errText }), { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } });
            }
            else {
                console.log("payment-request email enqueued for", storeEmail);
            }
        }
        catch (e) {
            console.error("payment-request email enqueue failed:", e);
            await supabase
                .from("medicolocal_pending_store_payments")
                .update({ status: "email_failed" })
                .eq("id", pendingId);
            return new Response(JSON.stringify({ error: "Payment link was created, but the email could not be sent. Please try again." }), { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        return new Response(JSON.stringify({
            pendingId,
            paymentLinkId: rpData.id,
            shortUrl: rpData.short_url,
            status: rpData.status,
        }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    catch (err) {
        console.error("create-store-payment-link exception:", err);
        return new Response(JSON.stringify({ error: err.message || "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
});
