// Generates an API key for a (store, software) pair, hashes it locally,
// and tries to push the raw key into the add-on's `menufy_connections` table.
// If the add-on is not ready to receive automatic registration, MENUfy keeps
// the connection active and returns the raw key once for manual setup.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders, jsonResponse, generateRawApiKey, sha256Hex } from "../_shared/addon-integration.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { store_id, software_id, force_regenerate } = await req.json();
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
    if (existing && !force_regenerate) {
      return jsonResponse({ connected: true, integration: true, already_connected: true, connection_id: existing.id });
    }

    // If a previous automatic registration failed, recycle that row instead of
    // leaving the UI stuck on a suspended connection with an unrecoverable key.
    const { data: suspended } = await admin
      .from("store_addon_connections")
      .select("id")
      .eq("store_id", store_id)
      .eq("software_id", software_id)
      .eq("status", "suspended")
      .order("connected_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    // Generate + hash key
    const { raw, prefix } = generateRawApiKey(store_id);
    const hash = await sha256Hex(raw);

    const permissions: string[] = software.data_permissions ?? [];

    const recycle = suspended || (force_regenerate ? existing : null);
    const writeConn = recycle
      ? admin
        .from("store_addon_connections")
        .update({
          api_key_hash: hash,
          api_key_prefix: prefix,
          status: "active",
          data_permissions: permissions,
          revoked_at: null,
          last_used_at: null,
        })
        .eq("id", recycle.id)
        .select()
        .single()
      : admin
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

    const { data: conn, error: connErr } = await writeConn;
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
      return jsonResponse({
        connected: true,
        integration: true,
        registration_mode: "manual",
        connection_id: conn.id,
        api_key: raw,
        api_key_prefix: prefix,
        warning: "The connection is active in MENUfy, but the add-on did not accept automatic registration. Copy this API key into the add-on side to enable data pull.",
        details: pushError,
      });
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
      registration_mode: "automatic",
      connection_id: conn.id,
      api_key: raw,
      api_key_prefix: prefix,
    });
  } catch (e) {
    return jsonResponse({ error: (e as Error).message }, 500);
  }
});
