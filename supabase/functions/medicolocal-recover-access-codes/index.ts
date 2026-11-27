import { stagedReleaseResponse } from '../_shared/medicolocal/release-gate.ts';
// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.
import { sendTemplateEmail } from "../_shared/transactional-email-templates/send-email.ts";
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
        const body = await req.json().catch(() => ({}));
        const storeName = String(body.storeName || "").trim();
        const ownerName = String(body.ownerName || "").trim();
        if (!storeName || !ownerName) {
            return new Response(JSON.stringify({ error: "storeName and ownerName are required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        const hostUrl = Deno.env.get("NEW_HOST_SUPABASE_URL") ||
            Deno.env.get("HOST_SUPABASE_URL");
        const hostKey = Deno.env.get("NEW_HOST_SERVICE_ROLE_KEY") ||
            Deno.env.get("HOST_SERVICE_ROLE_KEY");
        const host = createClient(hostUrl, hostKey);
        // Match by store name AND (owner_name OR second_owner_name) — case-insensitive
        const { data: stores, error } = await host
            .from("medicolocal_stores")
            .select("id, name, access_code, admin_password, email, owner_email, owner_name, second_owner_name, second_owner_email")
            .ilike("name", storeName)
            .or(`owner_name.ilike.${ownerName},second_owner_name.ilike.${ownerName}`);
        if (error)
            throw error;
        if (!stores || stores.length === 0) {
            return new Response(JSON.stringify({ success: false, matched: 0, message: "No stores found matching that store name and owner name." }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        // Group stores by recipient email. Prefer owner_email (matching the owner that submitted),
        // fall back to store-level email.
        const groups = new Map();
        for (const s of stores) {
            const matchesPrimary = (s.owner_name || "").toLowerCase().trim() === ownerName.toLowerCase();
            const matchesSecond = (s.second_owner_name || "").toLowerCase().trim() === ownerName.toLowerCase();
            let recipientEmail = null;
            let displayName = ownerName;
            if (matchesPrimary) {
                recipientEmail = (s.owner_email || s.email) ?? null;
                displayName = s.owner_name || ownerName;
            }
            else if (matchesSecond) {
                recipientEmail = (s.second_owner_email || s.email) ?? null;
                displayName = s.second_owner_name || ownerName;
            }
            else {
                // ilike fuzzy match — default to store email
                recipientEmail = s.email ?? null;
            }
            if (!recipientEmail)
                continue;
            const key = recipientEmail.toLowerCase();
            if (!groups.has(key))
                groups.set(key, { ownerName: displayName, stores: [] });
            groups.get(key).stores.push({
                name: s.name,
                access_code: s.access_code,
                admin_password: s.admin_password,
            });
        }
        if (groups.size === 0) {
            return new Response(JSON.stringify({
                success: false,
                matched: stores.length,
                message: "Matched stores have no registered email address on file. Please contact support.",
            }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        // Send one email per unique recipient via the cloud (this) project's
        // send-transactional-email function.
        const cloudUrl = Deno.env.get("SUPABASE_URL");
        const cloudKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
        const cloud = createClient(cloudUrl, cloudKey);
        let sent = 0;
        const errors = [];
        for (const [email, group] of groups.entries()) {
            let sendErr = null;
            try {
                await sendTemplateEmail("access-code-recovery", email, {
                    idempotencyKey: `access-code-recovery-${email}-${new Date().toISOString().slice(0, 13)}`,
                    templateData: {
                        ownerName: group.ownerName,
                        stores: group.stores,
                    },
                });
            }
            catch (e) {
                sendErr = { message: e?.code || String(e) };
            }
            if (sendErr) {
                errors.push(`${email}: ${sendErr.message || "send failed"}`);
            }
            else {
                sent += 1;
            }
        }
        // Mask the recipient email(s) for display: a***@domain
        const maskedEmails = Array.from(groups.keys()).map((e) => {
            const [local, domain] = e.split("@");
            if (!domain)
                return e;
            const masked = local.length <= 2
                ? local[0] + "*"
                : local[0] + "*".repeat(Math.max(1, local.length - 2)) + local.slice(-1);
            return `${masked}@${domain}`;
        });
        return new Response(JSON.stringify({
            success: sent > 0,
            matched: stores.length,
            emailed: sent,
            recipients: maskedEmails,
            errors: errors.length ? errors : undefined,
        }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    catch (e) {
        console.error("recover-access-codes error", e);
        return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
});
