// Dispatches webhook events from SALEzy to a connected add-on's webhook endpoint.
// Signs payload with HMAC-SHA256 (secret = the API key hash) and retries up to 3x.
//
// Body: { store_id, software_id, event, data }

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders, jsonResponse, hmacSha256Hex } from "../_shared/addon-integration.ts";
import { getHostUrl, getHostServiceRoleKey } from "../_shared/host-client.ts";

const HOST_URL = getHostUrl();
const HOST_KEY = getHostServiceRoleKey();

const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 5000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { store_id, software_id, event, data } = await req.json();
    if (!store_id || !software_id || !event) {
      return jsonResponse({ error: "store_id, software_id and event are required" }, 400);
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } });

    const { data: software } = await admin
      .from("medico_platform_softwares")
      .select("webhook_enabled, webhook_endpoint")
      .eq("id", software_id)
      .maybeSingle();

    if (!software?.webhook_enabled || !software?.webhook_endpoint) {
      return jsonResponse({ skipped: true, reason: "webhook not enabled" });
    }

    const { data: conn } = await admin
      .from("medico_store_addon_connections")
      .select("id, api_key_hash, status")
      .eq("store_id", store_id)
      .eq("software_id", software_id)
      .eq("status", "active")
      .maybeSingle();
    if (!conn) {
      return jsonResponse({ skipped: true, reason: "no active connection" });
    }

    const payload = {
      event,
      store_id,
      timestamp: new Date().toISOString(),
      data: data ?? {},
    };
    const body = JSON.stringify(payload);
    const signature = await hmacSha256Hex(conn.api_key_hash, body);

    let attempt = 0;
    let delivered = false;
    let lastStatus: number | null = null;
    let lastError: string | null = null;
    let lastBody: string | null = null;

    while (attempt < MAX_ATTEMPTS && !delivered) {
      attempt += 1;
      try {
        const res = await fetch(software.webhook_endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-SALEzy-Signature": signature,
            "X-SALEzy-Event": event,
          },
          body,
        });
        lastStatus = res.status;
        lastBody = (await res.text()).slice(0, 2000);
        if (res.ok) {
          delivered = true;
        }
      } catch (e) {
        lastError = (e as Error).message;
      }

      // Log each attempt
      await admin.from("medico_webhook_logs").insert({
        store_id,
        software_id,
        connection_id: conn.id,
        event,
        endpoint: software.webhook_endpoint,
        request_payload: payload,
        response_status: lastStatus,
        response_body: lastBody,
        error: lastError,
        attempt,
        delivered_at: delivered ? new Date().toISOString() : null,
      });

      if (!delivered && attempt < MAX_ATTEMPTS) await sleep(RETRY_DELAY_MS);
    }

    return jsonResponse({ delivered, attempts: attempt, last_status: lastStatus });
  } catch (e) {
    return jsonResponse({ error: (e as Error).message }, 500);
  }
});
