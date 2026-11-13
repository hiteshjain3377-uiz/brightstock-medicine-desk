// One-shot dev helper: extend PUNJABI GHAR (DAD247) main subscription
// so the store is no longer frozen, while leaving its addons expired.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const URL = Deno.env.get("NEW_HOST_SUPABASE_URL") || Deno.env.get("HOST_SUPABASE_URL")!;
const KEY = Deno.env.get("NEW_HOST_SERVICE_ROLE_KEY") || Deno.env.get("HOST_SERVICE_ROLE_KEY")!;
const sb = createClient(URL, KEY);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { data: stores } = await sb
      .from("medico_stores")
      .select("id,name,status")
      .or("name.ilike.%PUNJABI%,slug.eq.DAD247");
    const store = (stores || [])[0];
    if (!store) return new Response(JSON.stringify({ error: "store not found", stores }), { status: 404, headers: { ...cors, "Content-Type": "application/json" } });

    const newEnd = new Date(Date.now() + 1000 * 60 * 60 * 24 * 180).toISOString(); // +180 days

    const { data: subs } = await sb
      .from("medico_store_subscriptions")
      .select("id, plan_type, end_date, payment_status, created_at")
      .eq("store_id", store.id)
      .order("created_at", { ascending: false });

    // Pick the most recent completed sub, or the most recent overall
    const target = (subs || []).find((s) => s.payment_status === "completed") || (subs || [])[0];
    let updated: any = null;
    if (target) {
      const { data } = await sb
        .from("medico_store_subscriptions")
        .update({ end_date: newEnd, payment_status: "completed" })
        .eq("id", target.id)
        .select()
        .single();
      updated = data;
    }

    const { data: storeUpdated } = await sb
      .from("medico_stores")
      .update({ status: "active" })
      .eq("id", store.id)
      .select("id,name,status")
      .single();

    return new Response(JSON.stringify({ ok: true, store: storeUpdated, sub: updated, subs }), {
      headers: { ...cors, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
  }
});
