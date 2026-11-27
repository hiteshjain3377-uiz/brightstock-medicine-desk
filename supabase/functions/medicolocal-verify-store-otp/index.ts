import { stagedReleaseResponse } from '../_shared/medicolocal/release-gate.ts';
// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getHostUrl, getHostServiceRoleKey } from "../_shared/medicolocal/host-client.ts";
const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const MAX_ATTEMPTS = 3;
const handler = async (req) => {
    const staged = stagedReleaseResponse(req); if (staged) return staged;
    if (req.method === "OPTIONS") {
        return new Response(null, { headers: corsHeaders });
    }
    try {
        const { email, otp } = await req.json();
        const normalizedEmail = (email || "").trim().toLowerCase();
        const normalizedOtp = (otp || "").trim();
        console.log("Verifying store OTP for email:", normalizedEmail);
        const supabase = createClient(getHostUrl(), getHostServiceRoleKey(), {
            auth: { persistSession: false },
        });
        // Look up the exact active OTP first. Multiple valid codes can briefly exist
        // because email delivery may be delayed/out-of-order after resend; matching by
        // code prevents a valid received code from being rejected as "incorrect".
        const { data: latest, error: latestError } = await supabase
            .from("medicolocal_store_admin_otp")
            .select("*")
            .eq("email", normalizedEmail)
            .eq("verified", false)
            .eq("otp_code", normalizedOtp)
            .gt("expires_at", new Date().toISOString())
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
        if (latestError) {
            console.error("Error fetching OTP:", latestError);
            throw new Error("Failed to verify OTP");
        }
        if (latest) {
            await supabase
                .from("medicolocal_store_admin_otp")
                .update({ verified: true })
                .eq("id", latest.id);
            console.log("Store OTP verified successfully for store:", latest.store_id);
            return new Response(JSON.stringify({
                success: true,
                store: latest.store_id ?? null,
            }), { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } });
        }
        // No exact match: use the newest active code only to count the wrong attempt.
        const { data: activeOtp, error: activeError } = await supabase
            .from("medicolocal_store_admin_otp")
            .select("*")
            .eq("email", normalizedEmail)
            .eq("verified", false)
            .gt("expires_at", new Date().toISOString())
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
        if (activeError) {
            console.error("Error fetching active OTP:", activeError);
            throw new Error("Failed to verify OTP");
        }
        if (!activeOtp) {
            return new Response(JSON.stringify({ success: false, reason: "expired", error: "Code expired or not found. Please request a new code." }), { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } });
        }
        const currentAttempts = activeOtp.attempts ?? 0;
        // Already exhausted attempts
        if (currentAttempts >= MAX_ATTEMPTS) {
            return new Response(JSON.stringify({
                success: false,
                reason: "too_many_attempts",
                attemptsRemaining: 0,
                error: "Too many attempts. Please request a new code.",
            }), { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } });
        }
        const newAttempts = currentAttempts + 1;
        await supabase
            .from("medicolocal_store_admin_otp")
            .update({ attempts: newAttempts })
            .eq("id", activeOtp.id);
        const remaining = Math.max(0, MAX_ATTEMPTS - newAttempts);
        return new Response(JSON.stringify({
            success: false,
            reason: remaining === 0 ? "too_many_attempts" : "incorrect",
            attemptsRemaining: remaining,
            error: remaining === 0
                ? "Too many attempts. Please request a new code."
                : "Incorrect code. Please try again.",
        }), { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } });
    }
    catch (error) {
        console.error("Error in verify-store-otp function:", error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { "Content-Type": "application/json", ...corsHeaders },
        });
    }
};
serve(handler);
