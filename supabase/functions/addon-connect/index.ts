// Generates an API key for a (store, software) pair, hashes it locally,
// and pushes the raw key into the add-on's Supabase `menufy_connections` table.
// Also fires a `connection.established` webhook if configured.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders, jsonResponse, generateRawApiKey, sha256Hex } from "../_shared/addon-integration.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { store_id, software_id } = await req.json();
    if (!store_id || !software_id) {
      return jsonResponse({ error: "store_id and software_id are required" }, 400);
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    // Load software config
    const { data: software, error: swErr } = await admin
      .from("platform_softwares")
      .select("id, name, addon_supabase_url, addon_supabase_anon_key, data_permissions, webhook_enabled, webhook_endpoint")
      .eq("id", software_id)
      .maybeSingle();
    if (swErr || !software) return jsonResponse({ error: "Software not found" }, 404);

    // Software with no integration => no API key needed (caller will treat as redirect-only)
    if (!software.addon_supabase_url || !software.addon_supabase_anon_key) {
      return jsonResponse({
        connected: false,
        integration: false,
        message: "Software has no integration configured; treat as redirect-only.",
      });
    }

    // Load store
    const { data: store, error: stErr } = await admin
      .from("stores")
      .select("id, name")
      .eq("id", store_id)
      .maybeSingle();
    if (stErr || !store) return jsonResponse({ error: "Store not found" }, 404);

    // Reuse existing active connection
    const { data: existing } = await admin
      .from("store_addon_connections")
      .select("id")
      .eq("store_id", store_id)
      .eq("software_id", software_id)
      .eq("status", "active")
      .maybeSingle();
    if (existing) {
      return jsonResponse({ connected: true, integration: true, already_connected: true, connection_id: existing.id });
    }

    // Generate + hash key
    const { raw, prefix } = generateRawApiKey(store_id);
    const hash = await sha256Hex(raw);

    const permissions: string[] = software.data_permissions ?? [];

    const { data: conn, error: connErr } = await admin
      .from("store_addon_connections")
      .insert({
        store_id,
        software_id,
        api_key_hash: hash,
        api_key_prefix: prefix,
        status: "active",
        data_permissions: permissions,
      })
      .select()
      .single();
    if (connErr || !conn) return jsonResponse({ error: connErr?.message || "Failed to create connection" }, 500);

    // Push raw key into add-on's Supabase
    const menufyApiBase = `${SUPABASE_URL}/functions/v1/menufy-api`;
    let pushOk = false;
    let pushError: string | null = null;
    try {
      const addonClient = createClient(software.addon_supabase_url, software.addon_supabase_anon_key, {
        auth: { persistSession: false },
      });
      const { error: pushErr } = await addonClient.from("menufy_connections").insert({
        store_id,
        store_name: store.name,
        api_key: raw,
        connected_at: new Date().toISOString(),
        data_permissions: permissions,
        menufy_api_base_url: menufyApiBase,
        status: "active",
      });
      if (pushErr) pushError = pushErr.message;
      else pushOk = true;
    } catch (e) {
      pushError = (e as Error).message;
    }

    if (!pushOk) {
      // Roll back: mark connection as suspended so it can be retried
      await admin.from("store_addon_connections")
        .update({ status: "suspended" })
        .eq("id", conn.id);
      return jsonResponse({
        error: "Failed to register API key with add-on Supabase",
        details: pushError,
      }, 502);
    }

    // Fire connection.established webhook (best-effort)
    if (software.webhook_enabled && software.webhook_endpoint) {
      try {
        await admin.functions.invoke("menufy-webhook-dispatch", {
          body: {
            store_id,
            software_id,
            event: "connection.established",
            data: {
              store_name: store.name,
              permissions,
              menufy_api_base_url: menufyApiBase,
            },
          },
        });
      } catch (_) { /* logged inside dispatcher */ }
    }

    return jsonResponse({
      connected: true,
      integration: true,
      connection_id: conn.id,
      api_key_prefix: prefix,
    });
  } catch (e) {
    return jsonResponse({ error: (e as Error).message }, 500);
  }
});
