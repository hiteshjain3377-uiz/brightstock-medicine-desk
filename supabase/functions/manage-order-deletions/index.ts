import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createHostClient } from "../_shared/host-client.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const b = await req.json();
    if (!uuid.test(String(b.store_id || "")) || !["list", "delete", "request", "approve", "reject", "seen"].includes(b.action))
      return json({ error: "Invalid request" }, 400);
    if (!["admin", "counter"].includes(b.mode) || typeof b.password !== "string" || !b.password.trim() || b.password.length > 200)
      return json({ error: "Enter your password to continue." }, 401);
    if (b.mode === "counter" && !["list", "request", "seen"].includes(b.action))
      return json({ error: "Only the store admin can decide deletion requests." }, 403);
    for (const key of ["order_id", "request_id"]) {
      if (b[key] != null && !uuid.test(String(b[key]))) return json({ error: "Invalid record" }, 400);
    }
    if (["delete", "request"].includes(b.action) && (typeof b.reason !== "string" || !b.reason.trim() || b.reason.length > 500))
      return json({ error: "Please enter a reason (up to 500 characters)." }, 400);
    const db = createHostClient();
    let counter: string | null = null;
    if (b.mode === "admin") {
      const { data, error } = await db.from("salezy_stores").select("admin_password, access_code").eq("id", b.store_id).maybeSingle();
      if (error) return json({ error: "Store verification unavailable" }, 503);
      const expected = data?.admin_password || data?.access_code;
      if (!expected || String(expected).trim() !== b.password.trim()) return json({ error: "Incorrect store admin password." }, 403);
    } else {
      if (typeof b.counter_name !== "string" || !b.counter_name || b.counter_name.length > 120) return json({ error: "Invalid counter" }, 400);
      const { data, error } = await db.from("salezy_store_counters").select("counter_name, password, is_active")
        .eq("store_id", b.store_id).eq("counter_name", b.counter_name).maybeSingle();
      if (error) return json({ error: "Counter verification unavailable" }, 503);
      if (!data?.is_active || !data.password || data.password !== b.password.trim()) return json({ error: "Incorrect counter password. Set a counter password before requesting deletion." }, 403);
      counter = data.counter_name;
    }
    const { data, error } = await db.rpc("salezy_manage_order_deletion", {
      _store_id: b.store_id, _action: b.action, _actor: counter || "Store Admin", _counter: counter,
      _order_id: b.order_id || null, _request_id: b.request_id || null, _reason: b.reason || null,
    });
    if (error) {
      if (/schema cache|does not exist|could not find/i.test(error.message))
        return json({ error: "Order deletion needs the SALEzy order-deletion update on your connected store service." }, 503);
      return json({ error: error.message }, 400);
    }
    return json({ data });
  } catch {
    return json({ error: "Order deletion could not be completed." }, 500);
  }
});