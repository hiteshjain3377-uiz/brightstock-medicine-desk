import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createHostClient, getHostServiceRoleKey } from "../_shared/host-client.ts";
import { verifyStaffSession } from "../_shared/order-staff-session.ts";
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  try {
    const b = await req.json();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.store_id || "") || typeof b.staff_token !== "string" || !Array.isArray(b.removals) || b.removals.length < 1 || b.removals.length > 100 || !["Return", "Expired", "Damaged", "Lost / Stolen", "Other"].includes(b.reason)) return reply({ error: "Invalid batch stock-out request" }, 400);
    const db = createHostClient();
    const { data: store, error } = await db.from("medico_stores").select("admin_password,access_code").eq("id", b.store_id).maybeSingle();
    if (error) return reply({ error: "Store access could not be verified" }, 403);
    const credential = String(store?.admin_password || store?.access_code || "").trim();
    if (!await verifyStaffSession(b.staff_token, getHostServiceRoleKey(), { storeId: b.store_id, mode: "admin" }, credential)) return reply({ error: "Only a verified store admin can adjust batch stock." }, 403);
    const result = await db.rpc("medico_stock_out_batches", { _store_id: b.store_id, _removals: b.removals, _reason: b.reason, _note: String(b.note || "").slice(0, 300), _supplier: String(b.supplier || "").slice(0, 120), _actor: "Store Admin" });
    if (result.error) return reply({ error: /schema cache|does not exist|could not find/i.test(result.error.message) ? "The connected store needs the batch stock-out update before saving." : result.error.message }, 400);
    return reply({ ok: true });
  } catch { return reply({ error: "Could not save batch stock-out. No changes were confirmed." }, 500); }
});