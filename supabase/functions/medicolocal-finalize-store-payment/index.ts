// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.
// Finalizes a store-signup payment. Called by the public payment-callback
// page with a pending_id. Verifies the Razorpay payment link status; if paid,
// creates the actual store + subscription + add-ons using the stored signup
// data. Idempotent — safe to call multiple times.
import { createHostClient } from "../_shared/medicolocal/host-client.ts";
import { sendTemplateEmail } from "../_shared/transactional-email-templates/send-email.ts";
import { storeRegistrationDetails } from "../_shared/store-registration-details.ts";
const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
};
function json(body, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
}
// Fallback access code generator: 3 store-name letters + 3 random digits (e.g., DOL636).
function generateAccessCodeFallback(storeName) {
    const letters = (storeName || "")
        .toUpperCase()
        .replace(/[^A-Z]/g, "")
        .slice(0, 3)
        .padEnd(3, "X");
    const digits = String(Math.floor(Math.random() * 1000)).padStart(3, "0");
    return `${letters}${digits}`;
}
Deno.serve(async (req) => {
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
        const { pendingId } = await req.json().catch(() => ({}));
        if (!pendingId || typeof pendingId !== "string") {
            return json({ error: "Invalid pendingId" }, 400);
        }
        const hostSupabase = createHostClient();
        const { data: pending, error: loadErr } = await hostSupabase
            .from("medicolocal_pending_store_payments")
            .select("*")
            .eq("id", pendingId)
            .maybeSingle();
        if (loadErr) {
            console.error("Pending finalization lookup failed:", loadErr);
            return json({ error: "Could not load pending payment. Please try again." }, 500);
        }
        if (!pending) {
            return json({ error: "Pending record not found" }, 404);
        }
        // Already finalized — return basic info, but not credentials.
        if (pending.status === "paid" && pending.created_store_id) {
            // Retry the persisted creation event safely; managed idempotency prevents duplicates.
            const emailResponse = await fetch(`${SUPABASE_URL}/functions/v1/send-transactional-email`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${SERVICE_ROLE}` },
                body: JSON.stringify({ templateName: "welcome", idempotencyKey: `welcome-${pending.created_store_id}` }),
            });
            if (!emailResponse.ok)
                console.error("Store email retry failed:", emailResponse.status, await emailResponse.text());
            return json({
                status: "paid",
                alreadyActivated: true,
                storeId: pending.created_store_id,
            });
        }
        // Determine how this payment was captured.
        // Path A: pending.payment_id is already set — the JS-checkout flow
        //         (pending-store-checkout) already verified the Razorpay
        //         signature, so skip the payment_link round-trip.
        // Path B: payment came in via the hosted Razorpay Payment Link — verify
        //         via the API as before.
        let paymentId = pending.payment_id || null;
        if (!paymentId) {
            if (!pending.razorpay_payment_link_id) {
                return json({ error: "Payment link missing" }, 400);
            }
            const auth = btoa(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`);
            const rpRes = await fetch(`https://api.razorpay.com/v1/payment_links/${pending.razorpay_payment_link_id}`, { headers: { Authorization: `Basic ${auth}` } });
            const rpData = await rpRes.json();
            if (!rpRes.ok) {
                console.error("Razorpay status fetch failed:", rpData);
                return json({ error: "Could not verify payment status" }, 502);
            }
            if (rpData.status !== "paid") {
                return json({ status: rpData.status || "pending", paid: false });
            }
            paymentId =
                Array.isArray(rpData.payments) && rpData.payments.length > 0
                    ? rpData.payments.find((p) => p.status === "captured")?.payment_id ||
                        rpData.payments[0].payment_id
                    : null;
        }
        // ---- Create store from signup data ----
        const sd = pending.signup_data;
        const storeName = String(sd.storeName || "").trim();
        const storeEmail = String(sd.storeEmail || pending.store_email).trim().toLowerCase();
        let accessCode = "";
        try {
            const { data: rpcCode, error: rpcErr } = await hostSupabase.rpc("medicolocal_generate_store_access_code", { _store_name: storeName });
            if (!rpcErr && typeof rpcCode === "string" && rpcCode.length > 0) {
                accessCode = rpcCode;
            }
        }
        catch {
            // ignore — fall back below
        }
        if (!accessCode) {
            accessCode = generateAccessCodeFallback(storeName);
        }
        const password = accessCode;
        const storeRow = {
            name: storeName,
            email: storeEmail,
            access_code: accessCode,
            admin_password: password,
            owner_name: String(sd.ownerName || "").trim(),
            owner_email: sd.ownerEmail ? String(sd.ownerEmail).trim().toLowerCase() : null,
            owner_contact_number: sd.ownerContactNumber || null,
            owner_whatsapp_number: sd.ownerWhatsappNumber || null,
            contact_number: sd.storeContactNumber || null,
            business_whatsapp_number: sd.storeWhatsappNumber || null,
            ...storeRegistrationDetails(sd.gst_number, sd.address_state),
            second_owner_name: sd.secondOwnerName || null,
            second_owner_email: sd.secondOwnerEmail
                ? String(sd.secondOwnerEmail).trim().toLowerCase()
                : null,
            second_owner_contact_number: sd.secondOwnerContactNumber || null,
            second_owner_whatsapp_number: sd.secondOwnerWhatsappNumber || null,
            status: "active",
            email_verified: !!sd.emailVerified,
            email_verified_at: sd.emailVerified ? new Date().toISOString() : null,
        };
        if (sd.country) {
            Object.assign(storeRow, {
                country_name: sd.country.country_name,
                address_country: sd.country.country_name,
                country_code: sd.country.country_code,
                currency: sd.country.currency_code,
                currency_symbol: sd.country.currency_symbol,
                currency_code: sd.country.currency_code,
            });
        }
        const { data: newStore, error: storeErr } = await hostSupabase
            .from("medicolocal_stores")
            .insert(storeRow)
            .select()
            .single();
        if (storeErr || !newStore) {
            console.error("Store insert failed:", storeErr);
            return json({ error: "Store creation failed", details: storeErr?.message }, 500);
        }
        // Subscription
        let createdSubscriptionId = null;
        let subStart = null;
        let subEnd = null;
        let planAmount = 0;
        if (sd.selectedPlan) {
            subStart = new Date();
            subEnd = new Date(subStart);
            subEnd.setMonth(subEnd.getMonth() + (sd.selectedPlan.duration || 1));
            // Store ONLY the plan portion as the subscription amount so the invoice
            // shows the plan price (₹X) and never the combined registration + add-ons total.
            planAmount = Number(sd.planPrice) || 0;
            const { data: newSub } = await hostSupabase
                .from("medicolocal_store_subscriptions")
                .insert({
                store_id: newStore.id,
                plan_type: sd.selectedPlan.id,
                start_date: subStart.toISOString(),
                end_date: subEnd.toISOString(),
                amount: planAmount,
                payment_status: "completed",
                upi_transaction_id: paymentId,
            })
                .select("id")
                .single();
            createdSubscriptionId = newSub?.id ?? null;
        }
        // Add-ons
        if (Array.isArray(sd.selectedAddonPlans) && sd.selectedAddonPlans.length > 0) {
            const addonStart = new Date();
            const addonRows = sd.selectedAddonPlans.map((p) => {
                const end = new Date(addonStart);
                end.setMonth(end.getMonth() + (p.duration_months || 1));
                return {
                    store_id: newStore.id,
                    addon_key: p.addon_key,
                    addon_plan_id: p.id,
                    amount: p.adjustedPrice ?? p.price,
                    start_date: addonStart.toISOString(),
                    end_date: end.toISOString(),
                    payment_status: "completed",
                    upi_transaction_id: paymentId,
                };
            });
            await hostSupabase.from("medicolocal_store_addon_subscriptions").insert(addonRows);
        }
        // Registration request audit row
        await hostSupabase.from("medicolocal_store_registration_requests").insert({
            store_name: storeName,
            owner_name: storeRow.owner_name,
            owner_email: storeRow.owner_email || storeEmail,
            owner_phone: storeRow.owner_contact_number,
            owner_contact_number: storeRow.owner_contact_number,
            owner_whatsapp_number: storeRow.owner_whatsapp_number,
            store_email: storeEmail,
            store_contact_number: storeRow.contact_number,
            store_whatsapp_number: storeRow.business_whatsapp_number,
            second_owner_name: storeRow.second_owner_name,
            second_owner_email: storeRow.second_owner_email,
            second_owner_contact_number: storeRow.second_owner_contact_number,
            second_owner_whatsapp_number: storeRow.second_owner_whatsapp_number,
            registration_fee: sd.registrationFee || 0,
            payment_status: "completed",
            status: "approved",
            created_store_id: newStore.id,
        });
        // Mark pending paid
        await hostSupabase
            .from("medicolocal_pending_store_payments")
            .update({
            status: "paid",
            created_store_id: newStore.id,
            payment_id: paymentId,
            paid_at: new Date().toISOString(),
        })
            .eq("id", pendingId);
        // Await delivery acceptance before the worker returns; never use detached fetches.
        const emailTasks = [];
        const sendEmail = (templateName, idempotencyKey, templateData) => {
            emailTasks.push(sendTemplateEmail(templateName, storeEmail, { idempotencyKey, templateData }));
        };
        const loginUrl = `${(sd.callbackOrigin || "https://medico.bisionn.in").replace(/\/$/, "")}/admin/login`;
        // Congratulations / Welcome email
        sendEmail("welcome", `welcome-${newStore.id}`, {
            name: storeRow.owner_name,
            storeName,
            loginUrl,
            accessCode,
            password,
        });
        // Subscription confirmation + E-Bill
        if (createdSubscriptionId && sd.selectedPlan && subStart && subEnd) {
            const fmt = (d) => {
                const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
                return `${String(d.getDate()).padStart(2, "0")} ${months[d.getMonth()]} ${d.getFullYear()}`;
            };
            const planId = String(sd.selectedPlan.id || "");
            const tierLabel = planId.startsWith("pro_") ? "Pro" : planId.startsWith("local_") ? "Local" : "Starter";
            const durationMonths = Number(sd.selectedPlan.duration) || 0;
            const planLabel = durationMonths > 0
                ? `${tierLabel} — ${durationMonths} Months`
                : (sd.selectedPlan.name || planId);
            const invoiceNumber = `MFB-${createdSubscriptionId.slice(0, 8).toUpperCase()}`;
            sendEmail("subscription-confirmation", `sub-confirm-${createdSubscriptionId}`, {
                ownerName: storeRow.owner_name,
                storeName,
                storeEmail,
                planLabel,
                tierLabel,
                durationMonths,
                startDate: fmt(subStart),
                endDate: fmt(subEnd),
                amount: planAmount,
                currencySymbol: "₹",
                paymentMethod: "Online",
                upiTransactionId: paymentId,
                invoiceNumber,
                invoiceDate: fmt(new Date()),
                isFreeTrial: planAmount === 0,
                loginUrl,
            });
        }
        const emailResults = await Promise.allSettled(emailTasks);
        for (const result of emailResults)
            if (result.status === "rejected")
                console.error("Store creation email failed:", result.reason);
        return json({
            status: "paid",
            paid: true,
            storeId: newStore.id,
            storeName,
            accessCode,
            password,
            ownerEmail: storeRow.owner_email || storeEmail,
        });
    }
    catch (err) {
        console.error("finalize-store-payment exception:", err);
        return json({ error: err.message || "Unknown error" }, 500);
    }
});
