import { stagedReleaseResponse } from '../_shared/medicolocal/release-gate.ts';
// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.
import { createClient } from "npm:@supabase/supabase-js@2";
const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
    const staged = stagedReleaseResponse(req); if (staged) return staged;
    if (req.method === "OPTIONS")
        return new Response(null, { headers: corsHeaders });
    try {
        const body = await req.json().catch(() => ({}));
        const accessCode = String(body.accessCode || "").trim();
        const currentPassword = String(body.currentPassword || "").trim();
        const newPassword = String(body.newPassword || "").trim();
        if (!accessCode || !currentPassword || !newPassword)
            return json({ ok: false, error: "missing_fields" }, 400);
        if (newPassword.length < 6 || newPassword.length > 128)
            return json({ ok: false, error: "invalid_length" }, 400);
        const url = Deno.env.get("NEW_HOST_SUPABASE_URL") || Deno.env.get("HOST_SUPABASE_URL");
        const key = Deno.env.get("NEW_HOST_SERVICE_ROLE_KEY") || Deno.env.get("HOST_SERVICE_ROLE_KEY");
        const client = createClient(url, key, { auth: { persistSession: false } });
        const { data, error } = await client
            .from("medicolocal_head_admin_settings")
            .select("id, access_code, password")
            .limit(1)
            .maybeSingle();
        if (error)
            throw error;
        if (!data)
            return json({ ok: false, error: "not_found" }, 404);
        if (accessCode !== data.access_code)
            return json({ ok: false, error: "unauthorized" });
        if (currentPassword !== data.password)
            return json({ ok: false, error: "wrong_current" });
        const { error: upErr } = await client
            .from("medicolocal_head_admin_settings")
            .update({ password: newPassword, updated_at: new Date().toISOString() })
            .eq("id", data.id);
        if (upErr)
            throw upErr;
        return json({ ok: true });
    }
    catch (e) {
        return json({ ok: false, error: e.message }, 500);
    }
});
