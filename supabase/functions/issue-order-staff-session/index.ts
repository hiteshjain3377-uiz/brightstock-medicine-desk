import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createHostClient, getHostServiceRoleKey } from "../_shared/host-client.ts";
import { credentialFingerprint, signStaffSession } from "../_shared/order-staff-session.ts";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const b = await req.json();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(b.store_id)) || !["admin", "counter"].includes(b.mode)
      || typeof b.password !== "string" || !b.password.trim() || b.password.length > 200) return json({ error: "Valid staff sign-in required." }, 401);
    const db = createHostClient();
    let expected: string | null = null;
    let counterName: string | null = null;
    if (b.mode === "admin") {
      const { data, error } = await db.from("salezy_stores").select("admin_password, access_code").eq("id", b.store_id).maybeSingle();
      if (error) return json({ error: "Store verification unavailable" }, 503);
      expected = data?.admin_password || data?.access_code;
    } else {
      if (typeof b.counter_name !== "string" || !b.counter_name || b.counter_name.length > 120) return json({ error: "Invalid counter" }, 400);
      const { data, error } = await db.from("salezy_store_counters").select("counter_name, password, is_active").eq("store_id", b.store_id).eq("counter_name", b.counter_name).maybeSingle();
      if (error) return json({ error: "Counter verification unavailable" }, 503);
      if (data?.is_active) { expected = data.password; counterName = data.counter_name; }
    }
    if (!expected || String(expected).trim() !== b.password.trim()) return json({ error: "Incorrect staff password." }, 403);
    const expiresAt = Date.now() + 12 * 60 * 60 * 1000;
    const secret = getHostServiceRoleKey();
    const token = await signStaffSession({ storeId: b.store_id, mode: b.mode, counterName, expiresAt, fingerprint: await credentialFingerprint(String(expected).trim(), secret) }, secret);
    return json({ token, expiresAt });
  } catch { return json({ error: "Staff verification unavailable" }, 503); }
});