import { stagedReleaseResponse } from '../_shared/medicolocal/release-gate.ts';
// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const maskEmail = (e) => {
    const [local, domain] = e.split("@");
    if (!domain)
        return e;
    const masked = local.length <= 2
        ? local[0] + "*"
        : local[0] + "*".repeat(Math.max(1, local.length - 2)) + local.slice(-1);
    return `${masked}@${domain}`;
};
Deno.serve(async (req) => {
    const staged = stagedReleaseResponse(req); if (staged) return staged;
    if (req.method === "OPTIONS")
        return new Response(null, { headers: corsHeaders });
    try {
        const body = await req.json().catch(() => ({}));
        const accessCode = String(body.accessCode || "").trim().toUpperCase();
        const storeName = String(body.storeName || "").trim();
        if (!accessCode || !storeName) {
            return new Response(JSON.stringify({ success: false, error: "Access code and store name are required." }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        const hostUrl = Deno.env.get("NEW_HOST_SUPABASE_URL") || Deno.env.get("HOST_SUPABASE_URL");
        const hostKey = Deno.env.get("NEW_HOST_SERVICE_ROLE_KEY") || Deno.env.get("HOST_SERVICE_ROLE_KEY");
        const host = createClient(hostUrl, hostKey, { auth: { persistSession: false } });
        const { data: store, error } = await host
            .from("medicolocal_stores")
            .select("id, name, access_code, email, owner_email, owner_name")
            .eq("access_code", accessCode)
            .maybeSingle();
        if (error)
            throw error;
        if (!store || store.name.trim().toLowerCase() !== storeName.toLowerCase()) {
            return new Response(JSON.stringify({ success: false, error: "No store found matching that access code and store name." }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        const recipientEmail = (store.owner_email || store.email || "").trim().toLowerCase();
        if (!recipientEmail) {
            return new Response(JSON.stringify({ success: false, error: "No registered email on file for this store. Contact support." }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        // Delegate OTP generation + email delivery to the existing send-store-otp function.
        const cloudUrl = Deno.env.get("SUPABASE_URL");
        const cloudKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
        const cloud = createClient(cloudUrl, cloudKey, { auth: { persistSession: false } });
        const { data: sendData, error: sendErr } = await cloud.functions.invoke("send-store-otp", {
            body: {
                email: recipientEmail,
                storeId: store.id,
                ownerName: store.owner_name || store.name,
            },
        });
        if (sendErr) {
            const ctx = sendErr?.context;
            let msg = sendErr.message || "Could not send verification code.";
            try {
                if (ctx && typeof ctx.json === "function") {
                    const j = await ctx.json();
                    if (j?.error)
                        msg = j.error;
                }
            }
            catch { /* ignore */ }
            return new Response(JSON.stringify({ success: false, error: msg }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        return new Response(JSON.stringify({
            success: true,
            storeId: store.id,
            maskedEmail: maskEmail(recipientEmail),
            expiresAt: sendData?.expiresAt ?? null,
        }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    catch (e) {
        console.error("request-store-password-reset error", e);
        return new Response(JSON.stringify({ success: false, error: e.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
});
