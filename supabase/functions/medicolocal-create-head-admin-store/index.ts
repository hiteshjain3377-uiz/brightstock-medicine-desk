import { stagedReleaseResponse } from '../_shared/medicolocal/release-gate.ts';
// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.
// Creates a store in the shared project on behalf of a verified Head Admin.
import { createHostClient } from "../_shared/medicolocal/host-client.ts";
const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const ALLOWED = [
    "name", "email", "owner_name", "owner_email", "owner_contact_number", "owner_whatsapp_number",
    "contact_number", "business_whatsapp_number", "second_owner_name", "second_owner_email",
    "second_owner_contact_number", "second_owner_whatsapp_number",
];
function fallbackCode(name) {
    const l = (name || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3).padEnd(3, "X");
    return l + String(Math.floor(Math.random() * 1000)).padStart(3, "0");
}
Deno.serve(async (req) => {
    const staged = stagedReleaseResponse(req); if (staged) return staged;
    if (req.method === "OPTIONS")
        return new Response(null, { headers: corsHeaders });
    try {
        const { accessCode, password, store } = await req.json().catch(() => ({}));
        if (!accessCode || !password || !store?.name || !store?.email) {
            return json({ ok: false, error: "missing_fields" }, 400);
        }
        const db = createHostClient();
        const { data: admin } = await db
            .from("medicolocal_head_admin_settings")
            .select("access_code, password")
            .eq("access_code", String(accessCode))
            .maybeSingle();
        if (!admin || admin.password !== String(password)) {
            return json({ ok: false, error: "unauthorized" }, 401);
        }
        const row = { status: "active" };
        for (const k of ALLOWED)
            if (store[k] !== undefined)
                row[k] = store[k];
        let code = "";
        const { data: rpc } = await db.rpc("medicolocal_generate_store_access_code", { _store_name: store.name });
        if (typeof rpc === "string" && rpc)
            code = rpc;
        if (!code)
            code = fallbackCode(store.name);
        row.access_code = code;
        row.admin_password = code;
        const { data: created, error } = await db.from("medicolocal_stores").insert(row).select("id").single();
        if (error || !created) {
            console.error("insert failed", error);
            return json({ ok: false, error: error?.message || "insert_failed" }, 500);
        }
        return json({ ok: true, storeId: created.id, accessCode: code, password: code });
    }
    catch (e) {
        console.error(e);
        return json({ ok: false, error: e.message }, 500);
    }
});
