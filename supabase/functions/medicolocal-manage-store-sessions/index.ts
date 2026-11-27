import { stagedReleaseResponse } from '../_shared/medicolocal/release-gate.ts';
// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.
import { createHostClient } from "../_shared/medicolocal/host-client.ts";
const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const uuidRe = /^[0-9a-f-]{36}$/i;
Deno.serve(async (req) => {
    const staged = stagedReleaseResponse(req); if (staged) return staged;
    if (req.method === "OPTIONS")
        return new Response("ok", { headers: cors });
    try {
        const body = await req.json().catch(() => ({}));
        const { action, store_id, session_token } = body ?? {};
        if (typeof store_id !== "string" || !uuidRe.test(store_id))
            return json({ error: "Invalid store_id" }, 400);
        if (typeof session_token !== "string" || session_token.length < 20 || session_token.length > 200)
            return json({ error: "Invalid session" }, 400);
        const db = createHostClient();
        const { data: me } = await db.from("medicolocal_store_admin_sessions").select("*")
            .eq("session_token", session_token).maybeSingle();
        if (action === "register") {
            const device_name = String(body.device_name ?? "Unknown device").slice(0, 120);
            const user_agent = String(req.headers.get("user-agent") ?? "").slice(0, 400);
            if (me) {
                if (me.store_id !== store_id || me.revoked_at)
                    return json({ revoked: true });
                await db.from("medicolocal_store_admin_sessions").update({ last_seen_at: new Date().toISOString() }).eq("id", me.id);
                return json({ ok: true });
            }
            const { error } = await db.from("medicolocal_store_admin_sessions").insert({ store_id, session_token, device_name, user_agent });
            if (error)
                throw error;
            return json({ ok: true });
        }
        // All other actions require a valid, active session for this store
        if (!me || me.store_id !== store_id || me.revoked_at)
            return json({ revoked: true });
        if (action === "check") {
            await db.from("medicolocal_store_admin_sessions").update({ last_seen_at: new Date().toISOString() }).eq("id", me.id);
            return json({ ok: true });
        }
        if (action === "list") {
            const { data, error } = await db.from("medicolocal_store_admin_sessions")
                .select("id, device_name, user_agent, created_at, last_seen_at")
                .eq("store_id", store_id).is("revoked_at", null).order("last_seen_at", { ascending: false });
            if (error)
                throw error;
            return json({ sessions: (data ?? []).map((s) => ({ ...s, current: s.id === me.id })) });
        }
        if (action === "revoke") {
            const target = body.target_id;
            const password = body.password;
            if (typeof target !== "string" || !uuidRe.test(target))
                return json({ error: "Invalid device" }, 400);
            if (typeof password !== "string" || !password)
                return json({ error: "Password required" }, 400);
            const host = createHostClient();
            const { data: store } = await host.from("medicolocal_stores")
                .select("admin_password, access_code").eq("id", store_id).maybeSingle();
            const expected = store?.admin_password || store?.access_code;
            if (!expected || password.trim() !== String(expected).trim())
                return json({ error: "Incorrect store admin password" }, 403);
            const { error } = await db.from("medicolocal_store_admin_sessions").update({ revoked_at: new Date().toISOString() })
                .eq("id", target).eq("store_id", store_id);
            if (error)
                throw error;
            return json({ ok: true });
        }
        return json({ error: "Unknown action" }, 400);
    }
    catch (e) {
        console.error(e);
        return json({ error: "Server error" }, 500);
    }
});
