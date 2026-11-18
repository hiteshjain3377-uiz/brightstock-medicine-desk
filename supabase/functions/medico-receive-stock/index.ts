import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createHostClient, getHostServiceRoleKey } from "../_shared/host-client.ts";
import { verifyStaffSession } from "../_shared/order-staff-session.ts";
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  try {
    const b = await req.json();
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuid.test(b.store_id || "") || typeof b.staff_token !== "string") return reply({ error: "Invalid stock request" }, 400);
    const db = createHostClient();
    const { data: store, error } = await db.from("medico_stores").select("admin_password,access_code").eq("id", b.store_id).maybeSingle();
    if (error || !store) return reply({ error: "Store access could not be verified" }, 403);
    if (!await verifyStaffSession(b.staff_token, getHostServiceRoleKey(), { storeId: b.store_id, mode: "admin" }, String(store.admin_password || store.access_code || "").trim())) return reply({ error: "Only a verified store admin can receive stock or read stock history." }, 403);
    if (b.action === "history") {
      const { data, error: historyError } = await db.from("medico_stock_movements").select("*").eq("store_id", b.store_id).order("created_at", { ascending: false }).limit(2000);
      if (historyError) return reply({ error: "The connected store needs the stock-history update." }, 400);
      return reply({ movements: data });
    }
    if (!uuid.test(b.item_id || "") || !uuid.test(b.receipt?.request_id || "")) return reply({ error: "Invalid medicine or request ID" }, 400);
    const result = await db.rpc("medico_receive_stock", { _store_id: b.store_id, _item_id: b.item_id, _receipt: b.receipt, _actor: "Store Admin" });
    if (result.error) return reply({ error: /schema cache|does not exist|could not find/i.test(result.error.message) ? "The connected store needs the restocking update before saving." : result.error.message }, 400);
    return reply({ ok: true, result: result.data });
  } catch { return reply({ error: "Stock was not confirmed. Retry with the same request." }, 500); }
});