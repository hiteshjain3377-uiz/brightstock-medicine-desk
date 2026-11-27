import { stagedReleaseResponse } from '../_shared/medicolocal/release-gate.ts';
// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.
// Sends MEDIco store-creation and subscription-confirmation emails for
// browser-triggered flows. Recipients and credentials always come from the
// saved store/subscription records, never from the browser, and only for
// records created in the last 30 minutes.
import { createHostClient } from "../_shared/medicolocal/host-client.ts";
import { sendTemplateEmail } from "../_shared/transactional-email-templates/send-email.ts";
const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FRESH_MS = 30 * 60 * 1000;
const fresh = (iso) => !!iso && Date.now() - new Date(iso).getTime() < FRESH_MS;
const str = (v, max = 200) => (typeof v === "string" ? v.slice(0, max) : undefined);
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const safeOrigin = (v) => {
    try {
        const u = new URL(String(v));
        return /(^|\.)bisionn\.in$|lovable\.app$|localhost$/.test(u.hostname) ? u.origin : "https://medico.bisionn.in";
    }
    catch {
        return "https://medico.bisionn.in";
    }
};
Deno.serve(async (req) => {
    const staged = stagedReleaseResponse(req); if (staged) return staged;
    if (req.method === "OPTIONS")
        return new Response("ok", { headers: corsHeaders });
    try {
        const body = await req.json().catch(() => ({}));
        const db = createHostClient();
        const loginUrl = `${safeOrigin(body.origin)}/admin/login`;
        if (body.kind === "welcome") {
            if (!UUID.test(String(body.storeId)))
                return json({ error: "Invalid store" }, 400);
            const { data: store } = await db.from("medicolocal_stores")
                .select("id, name, owner_name, email, access_code, admin_password, created_at")
                .eq("id", body.storeId).maybeSingle();
            if (!store || !fresh(store.created_at))
                return json({ error: "Store not eligible" }, 404);
            const r = await sendTemplateEmail("welcome", String(store.email).trim().toLowerCase(), {
                idempotencyKey: `welcome-${store.id}`,
                templateData: { name: store.owner_name, storeName: store.name, loginUrl, accessCode: store.access_code, password: store.admin_password },
            });
            return json({ success: true, ...r });
        }
        if (body.kind === "subscription") {
            if (!UUID.test(String(body.subscriptionId)))
                return json({ error: "Invalid subscription" }, 400);
            const { data: sub } = await db.from("medicolocal_store_subscriptions")
                .select("id, store_id, amount, created_at").eq("id", body.subscriptionId).maybeSingle();
            if (!sub || !fresh(sub.created_at))
                return json({ error: "Subscription not eligible" }, 404);
            const { data: store } = await db.from("medicolocal_stores")
                .select("name, owner_name, email").eq("id", sub.store_id).maybeSingle();
            if (!store)
                return json({ error: "Store not found" }, 404);
            const d = body.details ?? {};
            const r = await sendTemplateEmail("subscription-confirmation", String(store.email).trim().toLowerCase(), {
                idempotencyKey: `sub-confirm-${sub.id}`,
                templateData: {
                    ownerName: store.owner_name, storeName: store.name, storeEmail: store.email,
                    planLabel: str(d.planLabel), tierLabel: str(d.tierLabel), durationMonths: num(d.durationMonths),
                    startDate: str(d.startDate), endDate: str(d.endDate),
                    amount: sub.amount, subtotal: num(d.subtotal), gstAmount: num(d.gstAmount), gstPercent: num(d.gstPercent),
                    currencySymbol: str(d.currencySymbol, 4) ?? "₹", paymentMethod: str(d.paymentMethod, 40),
                    upiTransactionId: str(d.upiTransactionId, 100) ?? null,
                    invoiceNumber: `MFB-${sub.id.slice(0, 8).toUpperCase()}`, invoiceDate: str(d.invoiceDate),
                    isFreeTrial: !sub.amount, loginUrl,
                },
            });
            return json({ success: true, ...r });
        }
        return json({ error: "Unknown email" }, 400);
    }
    catch (e) {
        console.error("medico-store-emails failed:", e);
        return json({ success: false, error: "Email could not be sent" }, 500);
    }
});
