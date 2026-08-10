// Returns the URL + service-role key of the shared "host" Supabase project
// that holds the SALEzy_* tables and SALEzy-* buckets. After the Phase 3
// cutover this points at NEW_HOST_*; if those are missing we fall back to
// the legacy HOST_* secrets, then to the local project (dev only).
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

export function getHostUrl(): string {
  return (
    Deno.env.get("NEW_HOST_SUPABASE_URL") ||
    Deno.env.get("HOST_SUPABASE_URL") ||
    Deno.env.get("SUPABASE_URL") ||
    ""
  );
}

export function getHostServiceRoleKey(): string {
  return (
    Deno.env.get("NEW_HOST_SERVICE_ROLE_KEY") ||
    Deno.env.get("HOST_SERVICE_ROLE_KEY") ||
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
    ""
  );
}

export function createHostClient(): SupabaseClient {
  return createClient(getHostUrl(), getHostServiceRoleKey(), {
    auth: { persistSession: false },
  });
}
