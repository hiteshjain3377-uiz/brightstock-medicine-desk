// Called from SALEzy Store Admin → My Softwares → Add Software → <Add-on>
// when the client pastes an API key issued by the add-on (e.g. Accountancy).
//
// Flow:
//   1. Look up the add-on definition in `platform_softwares` by id.
//   2. POST `${addon_base_url}/verify` with `Authorization: Bearer <pasted_key>`
//      and a small JSON body identifying this SALEzy branch.
//   3. On 200 → store an `installed_addons` row (encrypted key + hash).
//   4. Return granted_permissions to the UI.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import {
  corsHeaders,
  jsonResponse,
  sha256Hex,
  encryptApiKey,
} from "../_shared/addon-integration.ts";
import { getHostUrl, getHostServiceRoleKey } from "../_shared/host-client.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const HOST_URL = getHostUrl();
const HOST_KEY = getHostServiceRoleKey();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = await req.json();
    const {
      store_id,
      software_id,
      api_key,
      connection_label,
    }: {
      store_id?: string;
      software_id?: string;
      api_key?: string;
      connection_label?: string | null;
    } = body || {};

    if (!store_id || !software_id) {
      return jsonResponse({ error: "store_id and software_id are required" }, 400);
    }
    if (!api_key || typeof api_key !== "string" || api_key.trim().length < 10) {
      return jsonResponse({ error: "Paste a valid API key (min 10 chars)" }, 400);
    }
    const raw = api_key.trim();
    if (raw.length > 512) return jsonResponse({ error: "api_key too long" }, 400);

    const admin = createClient(HOST_URL, HOST_KEY, {
      auth: { persistSession: false },
    });

    // Look up the add-on (lives in platform_softwares; addon_supabase_url = base URL)
    const { data: software, error: swErr } = await admin
      .from("medico_platform_softwares")
      .select("id, name, addon_supabase_url")
      .eq("id", software_id)
      .maybeSingle();
    if (swErr || !software) return jsonResponse({ error: "Add-on not found" }, 404);
    if (!software.addon_supabase_url) {
      return jsonResponse({
        error: "This add-on hasn't published a base URL yet. Ask SALEzy HeadAdmin to set it.",
      }, 400);
    }

    // Confirm store
    const { data: store, error: stErr } = await admin
      .from("medico_stores")
      .select("id, name")
      .eq("id", store_id)
      .maybeSingle();
    if (stErr || !store) return jsonResponse({ error: "Store not found" }, 404);

    // Call the add-on's /verify endpoint
    const baseUrl = software.addon_supabase_url.replace(/\/$/, "");
    let verifyResp: Response;
    try {
      verifyResp = await fetch(`${baseUrl}/verify`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${raw}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          source_software_slug: "SALEzy",
          source_store_id: store.id,
          source_store_name: store.name,
        }),
      });
    } catch (e) {
      return jsonResponse({
        error: `Could not reach add-on at ${baseUrl}/verify: ${(e as Error).message}`,
      }, 502);
    }
    let verifyJson: any = {};
    try {
      verifyJson = await verifyResp.json();
    } catch (_) { /* tolerate non-JSON */ }
    if (!verifyResp.ok) {
      return jsonResponse({
        error: verifyJson?.error || `Add-on rejected the key (HTTP ${verifyResp.status})`,
      }, 401);
    }

    const grantedPermissions: string[] = Array.isArray(verifyJson?.permissions)
      ? verifyJson.permissions
      : [];

    const slug = (verifyJson?.addon_slug || software.name || "addon")
      .toString()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");

    const hash = await sha256Hex(raw);
    const prefix = raw.slice(0, Math.min(12, raw.length));
    const encrypted = await encryptApiKey(raw);

    // Mint an INBOUND key — used by the add-on to write back into SALEzy
    // (e.g. expense line-items → inventory). Shown to the operator ONCE.
    const inboundRandom = crypto.getRandomValues(new Uint8Array(24));
    const inboundRaw = `SALEzy_in_${store.id.slice(0, 8)}_${Array.from(inboundRandom)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")}`;
    const inboundHash = await sha256Hex(inboundRaw);
    const inboundPrefix = inboundRaw.slice(0, 16);
    // Default reverse-channel grants — for now: write inventory.
    const inboundPermissions = ["inventory.write"];

    // Upsert by (store_id, addon_slug, api_key_hash) — unique idx prevents duplicates
    const { data: existing } = await admin
      .from("medico_installed_addons")
      .select("id")
      .eq("store_id", store_id)
      .eq("addon_slug", slug)
      .eq("api_key_hash", hash)
      .maybeSingle();

    const writePromise = existing
      ? admin.from("medico_installed_addons").update({
          addon_name: software.name,
          addon_base_url: baseUrl,
          api_key_prefix: prefix,
          api_key_encrypted: encrypted,
          granted_permissions: grantedPermissions,
          status: "active",
          last_error: null,
          connection_label: connection_label ?? null,
          inbound_key_prefix: inboundPrefix,
          inbound_key_hash: inboundHash,
          inbound_permissions: inboundPermissions,
        }).eq("id", existing.id).select().single()
      : admin.from("medico_installed_addons").insert({
          store_id,
          addon_slug: slug,
          addon_name: software.name,
          addon_base_url: baseUrl,
          api_key_hash: hash,
          api_key_prefix: prefix,
          api_key_encrypted: encrypted,
          granted_permissions: grantedPermissions,
          status: "active",
          connection_label: connection_label ?? null,
          inbound_key_prefix: inboundPrefix,
          inbound_key_hash: inboundHash,
          inbound_permissions: inboundPermissions,
        }).select().single();

    const { data: row, error: writeErr } = await writePromise;
    if (writeErr || !row) {
      return jsonResponse({ error: writeErr?.message || "Failed to save install" }, 500);
    }

    return jsonResponse({
      installed: true,
      installed_addon_id: row.id,
      addon_slug: slug,
      addon_name: software.name,
      api_key_prefix: prefix,
      granted_permissions: grantedPermissions,
      // Reverse channel — give back to operator ONCE so they can paste it
      // into the add-on's "Source connection" form.
      inbound_api_key: inboundRaw,
      inbound_api_key_prefix: inboundPrefix,
      inbound_permissions: inboundPermissions,
      inbound_endpoint: `${SUPABASE_URL.replace(/\/$/, "")}/functions/v1/addon-inbound-inventory`,
    });
  } catch (e) {
    return jsonResponse({ error: (e as Error).message }, 500);
  }
});
