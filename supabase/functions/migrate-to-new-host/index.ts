// One-shot migrator: copies this SALEzy project's public tables and storage
// objects into the new host project, prefixing tables with `SALEzy_` and
// buckets with `SALEzy-`. No auth users to migrate (verified empty).
//
// Invoke with: { phase: "tables" | "storage" | "verify", from_table?: string }

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { TABLES, BUCKETS } from "./tables.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SRC_URL = Deno.env.get("SUPABASE_URL")!;
const SRC_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const HOST_URL = Deno.env.get("NEW_HOST_SUPABASE_URL")!;
const HOST_KEY = Deno.env.get("NEW_HOST_SERVICE_ROLE_KEY")!;

const BATCH = 500;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// For tables whose host has additional UNIQUE constraints beyond `id`,
// upsert on the natural key so source rows replace any seed/test rows.
const CONFLICT_KEYS: Record<string, string> = {
  stores: "slug",
  addon_plans: "addon_key,duration_months",
  subscription_plans: "plan_key",
};

async function copyTable(name: string) {
  const src = createClient(SRC_URL, SRC_KEY, { auth: { persistSession: false } });
  const dst = createClient(HOST_URL, HOST_KEY, { auth: { persistSession: false } });
  const onConflict = CONFLICT_KEYS[name] ?? "id";
  let from = 0;
  let copied = 0;
  while (true) {
    const { data, error } = await src
      .from(name)
      .select("*")
      .range(from, from + BATCH - 1);
    if (error) return { name, copied, error: error.message };
    if (!data || data.length === 0) break;
    const { error: insErr } = await dst
      .from(`SALEzy_${name}`)
      .upsert(data, { onConflict, ignoreDuplicates: false });
    if (insErr) return { name, copied, error: insErr.message };
    copied += data.length;
    if (data.length < BATCH) break;
    from += BATCH;
  }
  return { name, copied, onConflict };
}

async function copyBucket(src: string, dst: string) {
  const srcClient = createClient(SRC_URL, SRC_KEY, { auth: { persistSession: false } });
  const dstClient = createClient(HOST_URL, HOST_KEY, { auth: { persistSession: false } });

  // Ensure dst bucket exists
  const { data: buckets } = await dstClient.storage.listBuckets();
  if (!buckets?.find((b) => b.name === dst)) {
    await dstClient.storage.createBucket(dst, { public: src !== "employee-faces" });
  }

  let copied = 0;
  const failed: string[] = [];

  async function walk(prefix: string) {
    const { data: entries, error } = await srcClient.storage
      .from(src)
      .list(prefix, { limit: 1000 });
    if (error || !entries) return;
    for (const e of entries) {
      const path = prefix ? `${prefix}/${e.name}` : e.name;
      // Folders have no id
      if (e.id === null) {
        await walk(path);
        continue;
      }
      const { data: blob, error: dErr } = await srcClient.storage.from(src).download(path);
      if (dErr || !blob) {
        failed.push(path);
        continue;
      }
      const { error: uErr } = await dstClient.storage
        .from(dst)
        .upload(path, blob, { upsert: true, contentType: blob.type || undefined });
      if (uErr) failed.push(`${path} :: ${uErr.message}`);
      else copied++;
    }
  }

  await walk("");
  return { bucket: src, dst, copied, failed: failed.length, failed_sample: failed.slice(0, 5) };
}

async function countRows(client: ReturnType<typeof createClient>, table: string) {
  const { count, error } = await client.from(table).select("*", { count: "exact", head: true });
  return error ? -1 : (count ?? 0);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const started = Date.now();
  try {
    const body = await req.json().catch(() => ({}));
    const { phase = "verify", from_table, bucket: only } = body as { phase?: string; from_table?: string; bucket?: string };

    if (phase === "tables") {
      const startIdx = from_table ? TABLES.indexOf(from_table) : 0;
      const list = TABLES.slice(startIdx >= 0 ? startIdx : 0);
      const results = [];
      for (const t of list) {
        const r = await copyTable(t);
        results.push(r);
        // safety: if we're approaching edge timeout (~150s), stop and report next cursor
        if (Date.now() - started > 120_000) {
          return json({
            phase,
            partial: true,
            results,
            next_from_table: TABLES[TABLES.indexOf(t) + 1] ?? null,
            duration_ms: Date.now() - started,
          });
        }
      }
      return json({ phase, results, duration_ms: Date.now() - started });
    }

    if (phase === "storage") {
      const list = only ? BUCKETS.filter((b) => b.src === only) : BUCKETS;
      const results = [];
      for (const b of list) {
        results.push(await copyBucket(b.src, b.dst));
        if (Date.now() - started > 120_000) {
          return json({ phase, partial: true, results, duration_ms: Date.now() - started });
        }
      }
      return json({ phase, results, duration_ms: Date.now() - started });
    }

    if (phase === "verify") {
      const src = createClient(SRC_URL, SRC_KEY, { auth: { persistSession: false } });
      const dst = createClient(HOST_URL, HOST_KEY, { auth: { persistSession: false } });
      const rows = [];
      for (const t of TABLES) {
        const [s, d] = await Promise.all([countRows(src, t), countRows(dst, `SALEzy_${t}`)]);
        rows.push({ table: t, source: s, host: d, match: s === d });
      }
      return json({
        phase,
        total_tables: rows.length,
        mismatches: rows.filter((r) => !r.match),
        all: rows,
        duration_ms: Date.now() - started,
      });
    }

    return json({ error: `unknown phase: ${phase}` }, 400);
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
