// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.
// Verify a Local-plan desktop install's license.
//
// Called by the SALEzy desktop app on launch + once per day.
// Input  : { install_id, license_key }
// Output : { valid, expires_at, plan_key, grace_days }
//
// Storage: license keys live in `subscription_plans`-linked rows in
// `medicolocal_store_subscriptions` (plan_type starts with "local_"). The desktop
// app is responsible for caching the last successful response and entering a
// grace period if offline.
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
const GRACE_DAYS = 7;
Deno.serve(async (req) => {
    if (req.method === "OPTIONS") {
        return new Response("ok", { headers: corsHeaders });
    }
    try {
        const body = (await req.json().catch(() => ({})));
        const install_id = (body.install_id ?? "").trim();
        const license_key = (body.license_key ?? "").trim();
        if (!install_id || !license_key) {
            return json({ error: "install_id and license_key are required" }, 400);
        }
        if (install_id.length > 64 || license_key.length > 128) {
            return json({ error: "input too long" }, 400);
        }
        const supabaseUrl = Deno.env.get("NEW_HOST_SUPABASE_URL") ||
            Deno.env.get("HOST_SUPABASE_URL") ||
            Deno.env.get("SUPABASE_URL");
        const serviceRoleKey = Deno.env.get("NEW_HOST_SERVICE_ROLE_KEY") ||
            Deno.env.get("HOST_SERVICE_ROLE_KEY") ||
            Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
        if (!supabaseUrl || !serviceRoleKey) {
            return json({ error: "server misconfigured" }, 500);
        }
        const supabase = createClient(supabaseUrl, serviceRoleKey, {
            auth: { persistSession: false },
        });
        // Look up the subscription by license_key. We store the license_key in the
        // `upi_transaction_id` text field on medicolocal_store_subscriptions (re-using
        // an existing column to avoid extra schema churn).
        const { data: sub, error } = await supabase
            .from("medicolocal_store_subscriptions")
            .select("plan_type, end_date, payment_status, store_id, install_id")
            .eq("upi_transaction_id", license_key)
            .like("plan_type", "local_%")
            .maybeSingle();
        if (error) {
            return json({ error: "lookup failed" }, 500);
        }
        if (!sub) {
            return json({ valid: false, reason: "unknown_license" }, 200);
        }
        // Bind license to install on first use.
        if (!sub.install_id) {
            await supabase
                .from("medicolocal_store_subscriptions")
                .update({ install_id })
                .eq("upi_transaction_id", license_key);
        }
        else if (sub.install_id !== install_id) {
            return json({ valid: false, reason: "install_mismatch" }, 200);
        }
        const validPayment = sub.payment_status === "completed" || sub.payment_status === "paid";
        const notExpired = !sub.end_date || new Date(sub.end_date) > new Date();
        const valid = validPayment && notExpired;
        return json({
            valid,
            reason: valid ? null : (!validPayment ? "unpaid" : "expired"),
            plan_key: sub.plan_type,
            expires_at: sub.end_date,
            grace_days: GRACE_DAYS,
        }, 200);
    }
    catch (e) {
        return json({ error: e.message }, 500);
    }
});
function json(body, status) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
}
