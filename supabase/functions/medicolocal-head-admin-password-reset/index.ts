import { stagedReleaseResponse } from '../_shared/medicolocal/release-gate.ts';
// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.
import { sendTemplateEmail } from "../_shared/transactional-email-templates/send-email.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const RECIPIENTS = [
    "dutta0650@gmail.com",
    "bleuaiofficial@gmail.com",
    "sampritydas06@gmail.com",
    "hiteshjain3377@gmail.com",
];
async function sign(data) {
    const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
    return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
function safeEqual(a, b) {
    if (a.length !== b.length)
        return false;
    let d = 0;
    for (let i = 0; i < a.length; i++)
        d |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return d === 0;
}
Deno.serve(async (req) => {
    const staged = stagedReleaseResponse(req); if (staged) return staged;
    if (req.method === "OPTIONS")
        return new Response(null, { headers: corsHeaders });
    try {
        const body = await req.json().catch(() => ({}));
        const action = String(body.action || "");
        if (action === "send") {
            const buf = new Uint32Array(1);
            crypto.getRandomValues(buf);
            const otp = String(100000 + (buf[0] % 900000));
            const expiresAt = Date.now() + 10 * 60 * 1000;
            const token = await sign(`${otp}.${expiresAt}`);
            const url = Deno.env.get("SUPABASE_URL");
            const svc = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
            const results = await Promise.allSettled(RECIPIENTS.map(async (email) => {
                await sendTemplateEmail("head-admin-otp", email, {
                    idempotencyKey: `head-admin-otp-${token.slice(0, 16)}-${email}`,
                    templateData: { otp, expiresInMinutes: 10 },
                });
            }));
            const sent = results.filter((r) => r.status === "fulfilled").length;
            if (sent === 0)
                return json({ ok: false, error: "send_failed" }, 502);
            return json({ ok: true, sent, total: RECIPIENTS.length, expiresAt, token });
        }
        if (action === "verify" || action === "reset") {
            const otp = String(body.otp || "").trim();
            const expiresAt = Number(body.expiresAt || 0);
            const token = String(body.token || "");
            if (!/^\d{6}$/.test(otp) || !expiresAt || !token)
                return json({ ok: false, error: "invalid_input" }, 400);
            if (Date.now() > expiresAt)
                return json({ ok: false, error: "expired" });
            if (!safeEqual(await sign(`${otp}.${expiresAt}`), token))
                return json({ ok: false, error: "invalid_code" });
            if (action === "verify")
                return json({ ok: true });
            const newPassword = String(body.newPassword || "").trim();
            if (newPassword.length < 6 || newPassword.length > 128)
                return json({ ok: false, error: "invalid_length" }, 400);
            const hostUrl = Deno.env.get("NEW_HOST_SUPABASE_URL") || Deno.env.get("HOST_SUPABASE_URL");
            const hostKey = Deno.env.get("NEW_HOST_SERVICE_ROLE_KEY") || Deno.env.get("HOST_SERVICE_ROLE_KEY");
            const client = createClient(hostUrl, hostKey, { auth: { persistSession: false } });
            const { data, error } = await client.from("medicolocal_head_admin_settings").select("id").limit(1).maybeSingle();
            if (error)
                throw error;
            if (!data)
                return json({ ok: false, error: "not_found" }, 404);
            const { error: upErr } = await client
                .from("medicolocal_head_admin_settings")
                .update({ password: newPassword, updated_at: new Date().toISOString() })
                .eq("id", data.id);
            if (upErr)
                throw upErr;
            return json({ ok: true });
        }
        return json({ ok: false, error: "unknown_action" }, 400);
    }
    catch (e) {
        return json({ ok: false, error: e.message }, 500);
    }
});
