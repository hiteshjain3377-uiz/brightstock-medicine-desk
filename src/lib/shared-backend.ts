import { createClient } from "@supabase/supabase-js";

// SharedBackend (new host) — holds SALEzy_* tables and SALEzy-* buckets.
// Publishable (anon) keys are safe in client code.
const SHARED_BACKEND_URL = "https://tgvnfnsrmbupoginoyqm.supabase.co";
const SHARED_BACKEND_PUBLISHABLE_KEY =
  "sb_publishable_eQpdslLjaHc59tsFEUThmA_8hTZtYeF";

export const sharedBackendClient = createClient(
  SHARED_BACKEND_URL,
  SHARED_BACKEND_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storage: typeof window !== "undefined" ? window.localStorage : undefined,
      // New storageKey to invalidate any stale session from the previous host.
      storageKey: "SALEzy-newhost-auth-v1",
    },
  }
);
