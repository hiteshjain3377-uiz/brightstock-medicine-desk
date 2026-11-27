import { stagedReleaseResponse } from '../_shared/medicolocal/release-gate.ts';
// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
Deno.serve(async (req) => {
    const staged = stagedReleaseResponse(req); if (staged) return staged;
    if (req.method === "OPTIONS")
        return new Response(null, { headers: corsHeaders });
    try {
        let body = {};
        try {
            body = await req.json();
        }
        catch {
            body = {};
        }
        const providedCode = String(body.accessCode || "").trim();
        const providedPassword = String(body.password || "").trim();
        if (!providedCode || !providedPassword) {
            return new Response(JSON.stringify({ accessCode: "", error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        const hostUrl = Deno.env.get("NEW_HOST_SUPABASE_URL") ||
            Deno.env.get("HOST_SUPABASE_URL");
        const hostKey = Deno.env.get("NEW_HOST_SERVICE_ROLE_KEY") ||
            Deno.env.get("HOST_SERVICE_ROLE_KEY");
        const client = createClient(hostUrl, hostKey);
        const { data, error } = await client
            .from("medicolocal_head_admin_settings")
            .select("access_code, password")
            .maybeSingle();
        if (error)
            throw error;
        // Require both access code and password to match before returning the code.
        if (!data ||
            providedCode !== String(data.access_code || "") ||
            providedPassword !== String(data.password || "")) {
            return new Response(JSON.stringify({ accessCode: "", error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        return new Response(JSON.stringify({ accessCode: data.access_code ?? "" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    catch (e) {
        return new Response(JSON.stringify({ accessCode: "", error: e.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
});
