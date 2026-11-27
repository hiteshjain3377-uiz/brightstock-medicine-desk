import { stagedReleaseResponse } from '../_shared/medicolocal/release-gate.ts';
// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body, status = 200) => new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
});
const localClient = () => createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
const hostClient = () => createClient(Deno.env.get("NEW_HOST_SUPABASE_URL") || Deno.env.get("HOST_SUPABASE_URL"), Deno.env.get("NEW_HOST_SERVICE_ROLE_KEY") || Deno.env.get("HOST_SERVICE_ROLE_KEY"));
async function verifyHeadAdmin(accessCode, password) {
    if (!accessCode || !password)
        return false;
    const { data } = await hostClient()
        .from("medicolocal_head_admin_settings")
        .select("access_code, password")
        .maybeSingle();
    if (!data)
        return false;
    return (accessCode === String(data.access_code || "") &&
        password === String(data.password || ""));
}
async function getCurrentPassword() {
    const c = hostClient();
    const { data } = await c
        .from("medicolocal_store_signup_gate_settings")
        .select("id, password")
        .limit(1)
        .maybeSingle();
    if (data)
        return String(data.password || "");
    // seed if missing
    const { data: ins } = await c
        .from("medicolocal_store_signup_gate_settings")
        .insert({ password: "START-SALEzy" })
        .select("password")
        .single();
    return String(ins?.password || "START-SALEzy");
}
Deno.serve(async (req) => {
    const staged = stagedReleaseResponse(req); if (staged) return staged;
    if (req.method === "OPTIONS")
        return new Response(null, { headers: corsHeaders });
    try {
        const body = await req.json().catch(() => ({}));
        const action = String(body.action || "");
        if (action === "verify") {
            const password = String(body.password || "");
            const current = await getCurrentPassword();
            return json({ ok: password === current });
        }
        if (action === "get") {
            const ok = await verifyHeadAdmin(String(body.accessCode || ""), String(body.password || ""));
            if (!ok)
                return json({ error: "unauthorized" }, 401);
            const current = await getCurrentPassword();
            return json({ password: current });
        }
        if (action === "update") {
            const ok = await verifyHeadAdmin(String(body.accessCode || ""), String(body.password || ""));
            if (!ok)
                return json({ error: "unauthorized" }, 401);
            const currentGate = String(body.currentGatePassword || "");
            const newPassword = String(body.newPassword || "").trim();
            if (!newPassword)
                return json({ error: "missing_password" }, 400);
            const existing = await getCurrentPassword();
            if (currentGate !== existing)
                return json({ error: "wrong_current" }, 400);
            const c = hostClient();
            const { data: row } = await c
                .from("medicolocal_store_signup_gate_settings")
                .select("id")
                .limit(1)
                .maybeSingle();
            if (row?.id) {
                const { error } = await c
                    .from("medicolocal_store_signup_gate_settings")
                    .update({ password: newPassword, updated_at: new Date().toISOString() })
                    .eq("id", row.id);
                if (error)
                    throw error;
            }
            else {
                await c.from("medicolocal_store_signup_gate_settings").insert({ password: newPassword });
            }
            return json({ ok: true });
        }
        return json({ error: "unknown_action" }, 400);
    }
    catch (e) {
        return json({ error: e.message }, 500);
    }
});
