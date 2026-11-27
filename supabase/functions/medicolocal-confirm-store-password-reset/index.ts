import { stagedReleaseResponse } from '../_shared/medicolocal/release-gate.ts';
// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const MAX_ATTEMPTS = 3;
Deno.serve(async (req) => {
    const staged = stagedReleaseResponse(req); if (staged) return staged;
    if (req.method === "OPTIONS")
        return new Response(null, { headers: corsHeaders });
    try {
        const body = await req.json().catch(() => ({}));
        const accessCode = String(body.accessCode || "").trim().toUpperCase();
        const otp = String(body.otp || "").trim();
        const newPassword = String(body.newPassword || "");
        if (!accessCode || !otp || !newPassword) {
            return new Response(JSON.stringify({ success: false, error: "Access code, OTP, and new password are required." }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        if (newPassword.length < 6) {
            return new Response(JSON.stringify({ success: false, error: "Password must be at least 6 characters." }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        const hostUrl = Deno.env.get("NEW_HOST_SUPABASE_URL") || Deno.env.get("HOST_SUPABASE_URL");
        const hostKey = Deno.env.get("NEW_HOST_SERVICE_ROLE_KEY") || Deno.env.get("HOST_SERVICE_ROLE_KEY");
        const host = createClient(hostUrl, hostKey, { auth: { persistSession: false } });
        const { data: store, error: storeErr } = await host
            .from("medicolocal_stores")
            .select("id, email, owner_email")
            .eq("access_code", accessCode)
            .maybeSingle();
        if (storeErr)
            throw storeErr;
        if (!store) {
            return new Response(JSON.stringify({ success: false, error: "Invalid access code." }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        const recipientEmail = (store.owner_email || store.email || "").trim().toLowerCase();
        // Find matching active OTP for this store + email
        const { data: match, error: matchErr } = await host
            .from("medicolocal_store_admin_otp")
            .select("*")
            .eq("store_id", store.id)
            .eq("email", recipientEmail)
            .eq("verified", false)
            .eq("otp_code", otp)
            .gt("expires_at", new Date().toISOString())
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
        if (matchErr)
            throw matchErr;
        if (!match) {
            // Count wrong attempt against newest active OTP
            const { data: active } = await host
                .from("medicolocal_store_admin_otp")
                .select("id, attempts")
                .eq("store_id", store.id)
                .eq("email", recipientEmail)
                .eq("verified", false)
                .gt("expires_at", new Date().toISOString())
                .order("created_at", { ascending: false })
                .limit(1)
                .maybeSingle();
            if (!active) {
                return new Response(JSON.stringify({ success: false, error: "Code expired or not found. Please request a new code." }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
            }
            const newAttempts = (active.attempts ?? 0) + 1;
            await host.from("medicolocal_store_admin_otp").update({ attempts: newAttempts }).eq("id", active.id);
            const remaining = Math.max(0, MAX_ATTEMPTS - newAttempts);
            return new Response(JSON.stringify({
                success: false,
                error: remaining === 0 ? "Too many attempts. Please request a new code." : "Incorrect code. Please try again.",
                attemptsRemaining: remaining,
            }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        // Mark OTP used and update password
        await host.from("medicolocal_store_admin_otp").update({ verified: true }).eq("id", match.id);
        const { error: updateErr } = await host
            .from("medicolocal_stores")
            .update({ admin_password: newPassword })
            .eq("id", store.id);
        if (updateErr)
            throw updateErr;
        return new Response(JSON.stringify({ success: true }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    catch (e) {
        console.error("confirm-store-password-reset error", e);
        return new Response(JSON.stringify({ success: false, error: e.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
});
